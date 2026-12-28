import { toIcs } from "@/features/calendar/ics";
import { isUuid } from "@/features/events/labels";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

// ?entry=<id> for one entry, ?person=<id> for a child's calendar, otherwise
// the caller's own. RLS decides what each caller can read.
export async function GET(request: Request) {
  const user = await getAuthUser();
  if (!user) return new Response("Sign in to download your calendar.", { status: 401 });
  const search = new URL(request.url).searchParams;
  const entry = search.get("entry");
  const person = search.get("person") ?? user.id;
  if ((entry !== null && !isUuid(entry)) || !isUuid(person)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const query = supabase.from("calendar_entries").select("*");
  const { data, error } = await (entry ? query.eq("id", entry) : query.eq("user_id", person)).order("starts_at", { ascending: false }).limit(1000);
  if (error) {
    console.error("calendar export failed:", error);
    return new Response("The calendar couldn't be prepared. Please try again.", { status: 500 });
  }
  if (entry && data.length === 0) return new Response("Not found", { status: 404 });
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const origin = `${request.headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  return new Response(toIcs(data.map((row) => ({ ...row, url: row.href && `${origin}${row.href}` }))), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${entry ? "sportfo-entry" : "sportfo-calendar"}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
