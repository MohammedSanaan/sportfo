import { getSupabaseEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

async function canReachDatabase(): Promise<boolean> {
  try {
    const { url, anonKey } = getSupabaseEnv();
    const response = await fetch(`${url}/rest/v1/rpc/health_check`, {
      headers: { apikey: anonKey },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    return response.ok && (await response.json()) === true;
  } catch {
    return false;
  }
}

// For uptime monitors: 200 when the app and its database answer, 503 when
// the database does not. Says nothing about versions, hosts or errors.
export async function GET() {
  const database = await canReachDatabase();
  return Response.json(
    { status: database ? "ok" : "degraded", database: database ? "ok" : "unreachable" },
    { status: database ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
