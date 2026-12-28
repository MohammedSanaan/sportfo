import { toCsv } from "./csv";

export function csvResponse(name: string, rows: Parameters<typeof toCsv>[0]): Response {
  return new Response(toCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name.replace(/[^a-z0-9-]+/gi, "-")}.csv"`, "Cache-Control": "private, no-store" },
  });
}
