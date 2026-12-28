import type { SlotDay } from "./components/RequestForm";

const DAY = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const TIME = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Groups start times by calendar day in India. */
export function groupSlots(starts: string[]): SlotDay[] {
  const days = new Map<string, SlotDay>();
  for (const iso of starts) {
    const date = new Date(iso);
    const label = DAY.format(date);
    const day = days.get(label) ?? { key: label, label, slots: [] };
    day.slots.push({ iso, label: TIME.format(date) });
    days.set(label, day);
  }
  return [...days.values()];
}
