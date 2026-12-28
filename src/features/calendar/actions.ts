"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerTranslations } from "@/i18n/server";
import { actionError, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { requireUser } from "@/lib/access/get-access";
import { parseEntryForm } from "./entry-form";

// RLS limits these writes to the caller's own personal and training entries.
export async function saveEntryAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const [{ t }, { user, supabase }] = await Promise.all([getServerTranslations(), requireUser("/workspace/calendar")]);
  const { entry, errors } = parseEntryForm(form);
  if (!entry) return { ok: false, fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(`calendarModule.form.errors.${key}`)])) };
  const id = optionalText(form, "entryId");
  const { data, error } = id
    ? await supabase.from("calendar_entries").update(entry).eq("id", id).select("id").maybeSingle()
    : await supabase.from("calendar_entries").insert({ ...entry, user_id: user.id }).select("id").maybeSingle();
  // An update RLS filters out succeeds with no row.
  if (error || !data) return actionError("save calendar entry", error ?? { code: "42501", message: "permission denied" });
  revalidatePath("/workspace/calendar", "layout");
  return { ok: true, message: t("calendarModule.form.saved"), redirectTo: `/workspace/calendar?month=${text(form, "starts").slice(0, 7)}` };
}

export async function deleteEntryAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser("/workspace/calendar");
  const { data, error } = await supabase.from("calendar_entries").delete().eq("id", text(form, "entryId")).select("id").maybeSingle();
  if (error || !data) return actionError("delete calendar entry", error ?? { code: "42501", message: "permission denied" });
  revalidatePath("/workspace/calendar", "layout");
  // This page is gone, so leave from the server: re-rendering it would 404
  // before the form could navigate away.
  redirect("/workspace/calendar");
}
