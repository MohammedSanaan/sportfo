import type { NextRequest } from "next/server";
import { auditFilters, type AuditRow } from "@/features/admin-console/audit";
import { toCsv } from "@/features/admin-console/format";
import { todayInIndia } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/server";

// POST because an export writes its own audit entry. The RPC checks that
// the caller is an administrator.
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && URL.parse(origin)?.host !== host) return new Response("Forbidden", { status: 403 });

  const form = await request.formData();
  const filters = auditFilters((name) => String(form.get(name) ?? ""));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_export_audit", { p_filters: { ...filters } });
  if (error) {
    console.error("admin_export_audit failed:", error);
    if (error.code === "42501") return new Response("Forbidden", { status: 403 });
    return new Response(null, { status: 303, headers: { Location: "/admin/audit?export=failed" } });
  }
  const csv = toCsv<AuditRow>(
    [
      { key: "created_at", header: "Time (UTC)" }, { key: "actor_sportfo_id", header: "Done by (SportFo ID)" }, { key: "actor_name", header: "Name" }, { key: "action", header: "Action" },
      { key: "entity_type", header: "Record type" }, { key: "entity_id", header: "Record" }, { key: "organisation", header: "Organisation" }, { key: "reason", header: "Reason" }, { key: "metadata", header: "Details" },
    ],
    data as unknown as AuditRow[],
  );
  // The byte order mark makes Excel read names in Indian scripts correctly.
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sportfo-audit-${todayInIndia()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
