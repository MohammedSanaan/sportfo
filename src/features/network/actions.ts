"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getServerTranslations } from "@/i18n/server";
import { actionError, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { getSiteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { POST_BUCKET } from "./data";
import { toSharePath } from "./share-link";

const FEED = "/workspace/network";

export async function createPostAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const fieldErrors: Record<string, string> = {};
  const body = text(form, "body");
  if (!body) fieldErrors.body = t("networkModule.form.bodyRequired");
  else if (body.length > 3000) fieldErrors.body = t("networkModule.form.bodyTooLong");

  // "public", "connections" or "organisation:<id>"
  const [audience, audienceOrg] = text(form, "audience").split(":");
  if (!audience) fieldErrors.audience = t("networkModule.form.audienceRequired");
  const author = text(form, "asOrg");
  const asOrg = author && author !== "me" ? author : null;

  const link = text(form, "link");
  const hosts = [new URL(getSiteOrigin()).host, (await headers()).get("host")].filter((host): host is string => Boolean(host));
  const linkPath = link ? toSharePath(link, hosts) : null;
  if (link && !linkPath) fieldErrors.link = t("networkModule.form.linkInvalid");

  const images = form.getAll("photo").map((path, index) => ({ path: String(path), alt: String(form.getAll("photoAlt")[index] ?? "") }));
  const agreed = form.has("agreed");
  if (images.length > 0 && !agreed) fieldErrors.agreed = t("networkModule.form.agreedRequired");
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_post", {
    p_kind: text(form, "kind") || "update",
    p_body: body,
    p_audience: audience,
    p_org: asOrg ?? audienceOrg,
    p_as_org: Boolean(asOrg),
    p_link_href: linkPath ?? undefined,
    p_link_title: optionalText(form, "linkTitle") ?? undefined,
    p_images: images,
    p_media_agreed: agreed,
  });
  if (error) return actionError("create_post", error);
  revalidatePath(FEED);
  return { ok: true, message: t("networkModule.form.published"), redirectTo: FEED };
}

export async function deletePostAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const supabase = await createClient();
  const { data: paths, error } = await supabase.rpc("delete_post", { p_post: text(form, "postId") });
  if (error) return actionError("delete_post", error);
  if (paths.length > 0) {
    // The post is already gone for everyone; a leftover file is only tidying.
    const removed = await supabase.storage.from(POST_BUCKET).remove(paths);
    if (removed.error) console.error("removing post photos failed:", removed.error);
  }
  revalidatePath(FEED, "layout");
  return { ok: true, message: t("networkModule.post.deleted"), redirectTo: optionalText(form, "returnTo") === "feed" ? FEED : undefined };
}

export async function setLikeAction(postId: string, liked: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_post_like", { p_post: postId, p_liked: liked });
  if (error) return actionError("set_post_like", error);
  revalidatePath(FEED, "layout");
  return { ok: true };
}

export async function setFollowAction(target: { userId?: string; orgId?: string }, follow: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_follow", { p_follow: follow, p_user: target.userId, p_org: target.orgId });
  if (error) return actionError("set_follow", error);
  revalidatePath(FEED, "layout");
  return { ok: true };
}

export async function addCommentAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const body = text(form, "body");
  if (!body) return { ok: false, fieldErrors: { body: t("networkModule.comments.required") } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_post_comment", { p_post: text(form, "postId"), p_body: body });
  if (error) return actionError("add_post_comment", error);
  revalidatePath(FEED, "layout");
  return { ok: true, message: t("networkModule.comments.added") };
}

export async function deleteCommentAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_post_comment", { p_comment: text(form, "commentId") });
  if (error) return actionError("delete_post_comment", error);
  revalidatePath(FEED, "layout");
  return { ok: true, message: t("networkModule.comments.deleted") };
}
