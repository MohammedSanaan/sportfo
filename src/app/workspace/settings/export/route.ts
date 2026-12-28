import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { todayInIndia } from "@/lib/format-date";

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.redirect(new URL("/auth?next=/workspace/settings", request.url));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) {
    console.error("export_my_data failed:", error);
    return new NextResponse("We couldn't prepare your file. Go back and try again.", { status: 500 });
  }
  const body = JSON.stringify({ exported_at: new Date().toISOString(), account: { id: user.id, email: user.email, phone: user.phone }, records: data }, null, 2);
  return new NextResponse(body, {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="sportfo-data-${todayInIndia()}.json"`, "Cache-Control": "no-store" },
  });
}
