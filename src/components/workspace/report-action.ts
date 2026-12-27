"use server";

import { createClient } from "@/lib/supabase/server";
import { getServerTranslations } from "@/i18n/server";
import { actionError, optionalText, text, type ActionResult } from "@/lib/actions/result";

export async function reportContentAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_content", {
    p_entity_type: text(form, "entityType"),
    p_entity_id: text(form, "entityId"),
    p_category: text(form, "category"),
    p_details: optionalText(form, "details") ?? undefined,
  });
  if (error) return actionError("report_content", error);
  return { ok: true, message: t("workspace.report.thanks") };
}
