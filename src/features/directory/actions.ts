"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, text, type ActionResult } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";

export async function saveListingAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const headline = text(form, "headline");
  if (headline.length < 3 || headline.length > 140) return { ok: false, fieldErrors: { headline: t("organisationsModule.errors.headline") } };
  const listed = form.get("listed") === "on";
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_member_listing", {
    p_registration_type: text(form, "registrationType"),
    p_headline: headline,
    p_about: text(form, "about"),
    p_sports: list(form, "sports"),
    p_city: text(form, "city"),
    p_state: text(form, "state"),
    p_listed: listed,
  });
  if (error) return actionError("save_member_listing", error);
  revalidatePath("/people", "layout");
  revalidatePath("/workspace/profile");
  return { ok: true, message: t(`organisationsModule.messages.${listed ? "listed" : "unlisted"}`) };
}

export async function takeDownListingAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const reason = text(form, "reason");
  if (!reason) return { ok: false, fieldErrors: { reason: t("organisationsModule.errors.reason") } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("moderate_member_listing", { p_slug: text(form, "slug"), p_reason: reason });
  if (error) return actionError("moderate_member_listing", error);
  revalidatePath("/people", "layout");
  redirect("/people");
}
