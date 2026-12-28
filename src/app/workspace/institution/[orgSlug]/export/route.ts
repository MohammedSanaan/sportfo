import type { NextRequest } from "next/server";
import { requireInstitution } from "@/features/institution/context";
import { csvResponse } from "@/features/institution/csv-response";
import type { RosterMember } from "@/features/institution/queries";
import { ROSTER_COLUMNS } from "@/features/institution/roster";
import { getServerTranslations } from "@/i18n/server";
import { todayInIndia } from "@/lib/format-date";

// export_roster checks for owner/admin and writes the audit entry.
export async function GET(request: NextRequest, { params }: RouteContext<"/workspace/institution/[orgSlug]/export">) {
  const { orgSlug } = await params;
  const [{ supabase, org }, { t }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  const cohort = request.nextUrl.searchParams.get("cohort");
  const { data, error } = await supabase.rpc("export_roster", { p_org: org.id, p_cohort: cohort || undefined });
  if (error) {
    console.error("export_roster failed:", error);
    return new Response(error.code === "42501" ? error.message : t("institutionModule.loadError"), { status: error.code === "42501" ? 403 : 500 });
  }
  const label = (key: string) => t(`institutionModule.export.${key}`);
  const rows = data as unknown as RosterMember[];
  return csvResponse(`${org.slug}-roster-${todayInIndia()}`, [
    [...ROSTER_COLUMNS.map(({ heading }) => heading), label("cohort"), label("status"), label("under18"), "SportFo ID", label("consents")],
    ...rows.map((row) => [...ROSTER_COLUMNS.map(({ field }) => row[field]), row.cohort, t(`institutionModule.status.${row.status}`), label(row.is_minor ? "yes" : "no"), row.sportfo_id,
      row.consents?.map((purpose) => t(`guardianModule.purposes.${purpose}`)).join("; ")]),
  ]);
}
