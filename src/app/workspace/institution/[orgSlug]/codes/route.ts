import type { NextRequest } from "next/server";
import { requireInstitution } from "@/features/institution/context";
import { csvResponse } from "@/features/institution/csv-response";
import { getServerTranslations } from "@/i18n/server";
import { todayInIndia } from "@/lib/format-date";

// POST because it replaces every unclaimed member's code. Server Actions
// check the origin themselves; a route handler has to do it here.
export async function POST(request: NextRequest, { params }: RouteContext<"/workspace/institution/[orgSlug]/codes">) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return new Response("Forbidden", { status: 403 });
  const { orgSlug } = await params;
  const [{ supabase }, { t }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  const { data, error } = await supabase.rpc("create_cohort_claim_codes", { p_cohort: request.nextUrl.searchParams.get("cohort") ?? "" });
  if (error) {
    console.error("create_cohort_claim_codes failed:", error);
    return new Response(error.code === "42501" ? error.message : t("institutionModule.loadError"), { status: error.code === "42501" ? 403 : 500 });
  }
  const label = (key: string) => t(`institutionModule.export.${key}`);
  return csvResponse(`${orgSlug}-claim-codes-${todayInIndia()}`, [
    [t("institutionModule.form.full_name"), t("institutionModule.form.roll_number"), label("claimedBy"), label("code"), label("link")],
    ...data.map((row) => [row.full_name, row.roll_number, label(row.is_minor ? "guardianOrChild" : "person"), row.code, `${origin}/claim/${row.code}`]),
  ]);
}
