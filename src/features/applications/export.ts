import { disclosedValue } from "@/features/opportunities/labels";
import { isUuid } from "@/features/opportunities/roles";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/server";
import { toCsv } from "./csv";
import { PROFILE_FIELDS, type DisclosedDocument, type DisclosedFields } from "./status";

/** CSV download for owners and admins. The RPC checks the role and writes the audit entry. */
export async function exportApplications(postingId: string): Promise<Response> {
  const notFound = () => new Response("Not found", { status: 404 });
  if (!isUuid(postingId)) return notFound();
  const [supabase, { t, locale }] = await Promise.all([createClient(), getServerTranslations()]);
  const { data, error } = await supabase.rpc("export_applications", { p_posting: postingId });
  if (error) {
    console.error("export_applications failed:", error);
    return error.code === "42501" ? new Response("Only the owner or an admin can export applications.", { status: 403 }) : notFound();
  }
  const c = (key: string) => t(`jobsModule.csv.${key}`);
  const rows = data.map((row) => {
    const fields = row.fields as DisclosedFields;
    const documents = (row.documents ?? []) as unknown as DisclosedDocument[];
    return [
      ...PROFILE_FIELDS.map((key) => (fields[key] ? [disclosedValue(t, key, fields[key])].flat().join("; ") : "")),
      t(`workspace.status.${row.status}`), formatDate(row.applied_at, locale), formatDateTime(row.interview_at, locale), c(row.is_junior ? "yes" : "no"),
      documents.map((document) => document.title).join("; "), row.cover_note,
    ];
  });
  const header = [...PROFILE_FIELDS.map((key) => t(`jobsModule.fields.${key}`)), c("status"), c("applied"), c("interview"), c("junior"), c("documents"), c("note")];
  return new Response(toCsv([header, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="applications-${todayInIndia()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
