import { toCsv } from "@/features/events/csv";
import { isUuid } from "@/features/events/labels";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { isoToIndiaInput } from "@/lib/format-date";

// The RPC checks the caller's role and writes the audit entry.
export async function GET(request: Request, { params }: RouteContext<"/workspace/organisations/[orgSlug]/events/[eventId]/export">) {
  const { eventId } = await params;
  if (!(await getAuthUser())) return new Response("Sign in to download this list.", { status: 401 });
  // Only a click inside SportFo should produce an audited export.
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Open this from the event page.", { status: 403 });
  if (!isUuid(eventId)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("export_event_registrants", { p_event: eventId });
  if (error) {
    console.error("export_event_registrants failed:", error);
    return error.code === "42501" ? new Response("Not found", { status: 404 }) : new Response("The list couldn't be prepared. Please try again.", { status: 500 });
  }
  const localTime = (iso: string | null) => isoToIndiaInput(iso).replace("T", " ");
  const csv = toCsv([
    ["Reference", "Name", "SportFo ID", "Category", "Status", "Age on event day", "Gender", "Under 18", "Registered by guardian", "Fee (INR)", "Payment", "Paid by", "Checked in (India time)", "Note", "Registered (India time)"],
    ...data.map((row) => [
      row.reference, row.display_name, row.sportfo_id, row.category_name, row.status, row.age_on_day, row.gender, row.is_junior ? "yes" : "no", row.by_guardian ? "yes" : "no",
      row.fee_inr, row.payment_status, row.payment_method, localTime(row.checked_in_at), row.note, localTime(row.created_at),
    ]),
  ]);
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="registrations.csv"', "Cache-Control": "no-store" },
  });
}
