"use client";

import { useId, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { WEEKDAYS } from "../options";
import type { AvailabilityRange } from "../validation";

const FIELD = "h-11 min-w-0 rounded-xl border border-border-default bg-surface px-3 text-sm text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function AvailabilityEditor({ defaultRanges, error }: { defaultRanges: AvailabilityRange[]; error?: string }) {
  const { t } = useTranslation();
  const id = useId();
  const [rows, setRows] = useState(() => defaultRanges.map((range, key) => ({ ...range, key })));
  const [nextKey, setNextKey] = useState(defaultRanges.length);
  const change = (key: number, patch: Partial<AvailabilityRange>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  function add() {
    const last = rows.at(-1);
    // Following on from the last row makes a working week quick to enter.
    const weekday = last ? WEEKDAYS[(WEEKDAYS.indexOf(last.weekday as (typeof WEEKDAYS)[number]) + 1) % 7] : 1;
    setRows([...rows, { weekday, start: last?.start ?? "09:00", end: last?.end ?? "17:00", key: nextKey }]);
    setNextKey(nextKey + 1);
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink-800">{t("servicesModule.form.availability")}</legend>
      <p className="mt-1 text-xs leading-relaxed text-ink-500">{t("servicesModule.form.availabilityHelp")}</p>
      <input type="hidden" name="availability" value={JSON.stringify(rows.map(({ weekday, start, end }) => ({ weekday, start, end })))} />
      <ul className="mt-3 flex flex-col gap-2.5">
        {rows.map((row, index) => (
          <li key={row.key} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:grid-cols-[10rem_8rem_auto_8rem_auto] sm:justify-start">
            <select aria-label={t("servicesModule.form.rowDay", { row: index + 1 })} value={row.weekday} onChange={(event) => change(row.key, { weekday: Number(event.target.value) })} className={`${FIELD} col-span-3 sm:col-span-1`}>
              {WEEKDAYS.map((day) => <option key={day} value={day}>{t(`servicesModule.weekdays.${day}`)}</option>)}
            </select>
            <input type="time" aria-label={t("servicesModule.form.rowStart", { row: index + 1 })} value={row.start} onChange={(event) => change(row.key, { start: event.target.value })} className={FIELD} />
            <span aria-hidden className="hidden text-sm text-ink-500 sm:block">{t("servicesModule.form.to")}</span>
            <input type="time" aria-label={t("servicesModule.form.rowEnd", { row: index + 1 })} value={row.end} onChange={(event) => change(row.key, { end: event.target.value })} className={FIELD} />
            <button type="button" onClick={() => setRows(rows.filter((other) => other.key !== row.key))} aria-label={t("servicesModule.form.rowRemove", { row: index + 1 })} className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-500 hover:bg-surface-muted hover:text-red-700">
              <Trash2 aria-hidden className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <button id={`${id}-add`} type="button" onClick={add} disabled={rows.length >= 28} className={buttonClass("secondary", "mt-3")}>
        <Plus aria-hidden className="h-4 w-4" />{t("servicesModule.form.addHours")}
      </button>
      {error && <p role="alert" className="mt-1.5 text-xs text-red-600">{error}</p>}
    </fieldset>
  );
}
