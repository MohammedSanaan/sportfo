import { csvResponse } from "@/features/institution/csv-response";
import { ROSTER_COLUMNS } from "@/features/institution/roster";

// Headings only: an example row would be imported by anyone who forgot to delete it.
export function GET() {
  return csvResponse("sportfo-roster-template", [ROSTER_COLUMNS.map(({ heading }) => heading)]);
}
