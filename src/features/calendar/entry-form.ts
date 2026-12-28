import { indiaInputToIso } from "../../lib/format-date.ts";

/** Reads the entry form. Whole days arrive as YYYY-MM-DD, times as YYYY-MM-DDTHH:MM. */
export function parseEntryForm(form: FormData) {
  const get = (key: string) => String(form.get(key) ?? "").trim();
  const allDay = get("all_day") === "on";
  const moment = (value: string) => indiaInputToIso(allDay && value ? `${value.slice(0, 10)}T00:00` : value);
  const errors: Record<string, string> = {};
  const title = get("title").slice(0, 200);
  const starts = moment(get("starts"));
  const ends = get("ends") ? moment(get("ends")) : null;
  if (!title) errors.title = "title";
  if (!starts) errors.starts = "starts";
  if (get("ends") && (!ends || (starts && ends < starts))) errors.ends = "ends";
  if (!starts || Object.keys(errors).length > 0) return { entry: null, errors };
  return {
    errors,
    entry: {
      title, starts_at: starts, ends_at: ends, all_day: allDay,
      source_type: get("source_type") === "training" ? "training" : "personal",
      location: get("location").slice(0, 200) || null,
      notes: get("notes").slice(0, 2000) || null,
    },
  };
}
