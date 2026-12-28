"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionError, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { getServerTranslations } from "@/i18n/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { todayInIndia } from "@/lib/format-date";
import { VAULT_CATEGORIES } from "./vault-file";
import { choice, isRealDate } from "./validation";
import { isUnderReview } from "./vault-queries";

const VAULT = "/workspace/vault";
const EXPIRED = { ok: false, message: "Your session has ended. Sign in again to continue." } as const;

/** Called after the browser has uploaded the file straight to storage. */
export async function addDocument(input: { title: string; category: string; path: string; mimeType: string; size: number }): Promise<NonNullable<ActionResult>> {
  const [user, supabase] = await Promise.all([getAuthUser(), createClient()]);
  if (!user) return EXPIRED;
  const { error } = await supabase.from("member_documents").insert({
    user_id: user.id, title: input.title.trim().slice(0, 160) || "Document", category: choice(input.category, VAULT_CATEGORIES) ?? "other",
    path: input.path, mime_type: input.mimeType, size_bytes: Math.max(1, Math.round(input.size)),
  });
  if (error) {
    const removed = await supabase.storage.from("member-documents").remove([input.path]);
    if (removed.error) console.error("addDocument cleanup failed:", removed.error);
    return actionError("addDocument", error);
  }
  revalidatePath(VAULT);
  return { ok: true };
}

export async function updateDocumentAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [user, supabase, { t }] = await Promise.all([getAuthUser(), createClient(), getServerTranslations()]);
  if (!user) return EXPIRED;
  const title = text(form, "title");
  const category = choice(text(form, "category"), VAULT_CATEGORIES);
  if (!title || title.length > 160) return { ok: false, fieldErrors: { title: t("profileModule.errors.title") } };
  if (!category) return { ok: false, fieldErrors: { category: t("profileModule.errors.choose") } };
  const { data, error } = await supabase.from("member_documents").update({ title, category }).eq("id", text(form, "id")).eq("user_id", user.id).select("id").maybeSingle();
  if (error || !data) return actionError("updateDocument", error);
  revalidatePath(VAULT, "layout");
  return { ok: true, message: t("profileModule.saved") };
}

export async function deleteDocumentAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [user, supabase, { t }] = await Promise.all([getAuthUser(), createClient(), getServerTranslations()]);
  if (!user) return EXPIRED;
  const { data: document, error } = await supabase.from("member_documents").select("id, path").eq("id", text(form, "id")).eq("user_id", user.id).maybeSingle();
  if (error || !document) return actionError("deleteDocument", error);
  if (await isUnderReview(supabase, user.id, document.path)) return { ok: false, message: t("profileModule.vault.deleteBlocked") };
  // File first: if storage fails, the row stays and the member can retry,
  // instead of believing a file is gone when it isn't. Both the storage
  // policy and the table trigger refuse if a review opened meanwhile.
  const removed = await supabase.storage.from("member-documents").remove([document.path]);
  if (removed.error) return actionError("deleteDocument storage", { message: removed.error.message });
  const deleted = await supabase.from("member_documents").delete().eq("id", document.id);
  if (deleted.error) return actionError("deleteDocument", deleted.error);
  revalidatePath(VAULT, "layout");
  // Redirect here, not in the browser: revalidating re-renders the deleted
  // page as "not found" and unmounts the form before it could navigate.
  redirect(VAULT);
}

export async function findOrganisations(query: string): Promise<Array<{ id: string; name: string; place: string }>> {
  const [user, supabase] = await Promise.all([getAuthUser(), createClient()]);
  const term = query.trim().replace(/[%_\\]/g, "\\$&");
  if (!user || term.length < 2) return [];
  const { data, error } = await supabase.from("organisations").select("id, name, city, state").eq("status", "active").ilike("name", `%${term}%`).order("name").limit(8);
  if (error) console.error("findOrganisations failed:", error);
  return (data ?? []).map((org) => ({ id: org.id, name: org.name, place: [org.city, org.state].filter(Boolean).join(", ") }));
}

export async function shareDocumentAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [user, supabase, { t }] = await Promise.all([getAuthUser(), createClient(), getServerTranslations()]);
  if (!user) return EXPIRED;
  const toOrganisation = text(form, "with") === "organisation";
  const reason = text(form, "reason");
  const expires = optionalText(form, "expires");
  const fieldErrors: Record<string, string> = {};
  if (toOrganisation && !text(form, "organisation")) fieldErrors.organisation = t("profileModule.errors.organisation");
  if (!toOrganisation && !/^sf\d{6}$/i.test(text(form, "sportfoId"))) fieldErrors.sportfoId = t("profileModule.errors.sportfoId");
  if (reason.length < 3 || reason.length > 200) fieldErrors.reason = t("profileModule.errors.reason");
  if (expires && (!isRealDate(expires) || expires < todayInIndia())) fieldErrors.expires = t("profileModule.errors.expiry");
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  const { error } = await supabase.rpc("share_document", {
    p_document_id: text(form, "id"), p_reason: reason, p_expires_on: expires ?? undefined,
    ...(toOrganisation ? { p_org_id: text(form, "organisation") } : { p_sportfo_id: text(form, "sportfoId") }),
  });
  if (error) return actionError("shareDocument", error);
  revalidatePath(VAULT, "layout");
  return { ok: true, message: t("profileModule.vault.shared") };
}

export async function revokeShareAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const { error } = await supabase.rpc("revoke_document_share", { p_share_id: text(form, "id") });
  if (error) return actionError("revokeShare", error);
  revalidatePath(VAULT, "layout");
  return { ok: true, message: t("profileModule.vault.revoked") };
}
