"use server";

import { revalidatePath } from "next/cache";
import { actionError, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { getServerTranslations } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";

const SETTINGS = "/workspace/settings";
const setup = () => Promise.all([createClient(), getServerTranslations()]);

export async function setDefaultContextAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await setup();
  const context = text(form, "context");
  // The function takes null for "home"; the generated type doesn't allow it.
  const { error } = await supabase.rpc("set_default_context", { p_context: (context === "home" ? null : context) as string });
  if (error) return actionError("setDefaultContext", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: t("profileModule.settings.contextSaved") };
}

export async function hideEverythingAction(): Promise<ActionResult> {
  const [supabase, { t }] = await setup();
  const { error } = await supabase.rpc("make_everything_private");
  if (error) return actionError("hideEverything", error);
  revalidatePath("/workspace", "layout");
  revalidatePath("/athletes");
  return { ok: true, message: t("profileModule.settings.hidden") };
}

export async function signOutAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await setup();
  const everywhere = text(form, "scope") === "all";
  const { error } = await supabase.auth.signOut({ scope: everywhere ? "global" : "others" });
  if (error) return actionError("signOut", { message: error.message });
  revalidatePath(everywhere ? "/" : SETTINGS, "layout");
  return everywhere ? { ok: true, redirectTo: "/auth" } : { ok: true, message: t("profileModule.settings.signedOutOthers") };
}

export async function createAccountRequestAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await setup();
  const kind = text(form, "kind");
  const details = optionalText(form, "details");
  if (!["data_export", "deletion", "duplicate_account", "correction"].includes(kind)) return { ok: false, fieldErrors: { kind: t("profileModule.errors.choose") } };
  if (kind === "deletion" && text(form, "acknowledge") !== "yes") return { ok: false, fieldErrors: { acknowledge: t("profileModule.errors.confirm") } };
  if (["duplicate_account", "correction"].includes(kind) && (details ?? "").length < 10) return { ok: false, fieldErrors: { details: t("profileModule.errors.details") } };
  const { error } = await supabase.rpc("create_account_request", { p_kind: kind, p_details: details ?? undefined });
  if (error) return actionError("createAccountRequest", error);
  revalidatePath(SETTINGS);
  return { ok: true, message: t("profileModule.settings.requestSent") };
}

export async function cancelAccountRequestAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await setup();
  const { error } = await supabase.rpc("cancel_account_request", { p_request_id: text(form, "id") });
  if (error) return actionError("cancelAccountRequest", error);
  revalidatePath(SETTINGS);
  return { ok: true, message: t("profileModule.settings.requestCancelled") };
}
