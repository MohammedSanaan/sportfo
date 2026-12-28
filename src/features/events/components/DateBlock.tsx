import { dateParts } from "../dates";

/** Decorative: the full date is always in the text beside it. */
export function DateBlock({ iso, locale }: { iso: string; locale: string }) {
  const { day, month } = dateParts(iso, locale);
  return (
    <span aria-hidden className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-brand-50 py-2 text-brand-800">
      <span className="text-xl leading-none font-bold tabular-nums">{day}</span>
      <span className="mt-1 text-xs font-semibold">{month}</span>
    </span>
  );
}
