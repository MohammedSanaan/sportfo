"use client";

import { useState } from "react";
import { formatDate } from "@/lib/format-date";
import { trendPositions, type TrendGroup, type TrendPoint, type RubricCriterion } from "../rubric";
import { useTalentStrings } from "../use-talent-strings";

/** One small chart per criterion. Nothing is averaged or added up. */
export function TrendCharts({ groups }: { groups: TrendGroup[] }) {
  const { m } = useTalentStrings();
  return (
    <div className="flex flex-col gap-10">
      {groups.map((group) => (
        <section key={group.versionId}>
          <h3 className="text-base font-semibold text-ink-900">{m("trends.rubric", { name: group.rubricName, version: group.version })}</h3>
          <div className="mt-5 grid gap-x-10 gap-y-9 xl:grid-cols-2">
            {group.series.map(({ criterion, points }) => <TrendChart key={criterion.key} criterion={criterion} points={points} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function TrendChart({ criterion, points }: { criterion: RubricCriterion; points: TrendPoint[] }) {
  const { m, locale } = useTalentStrings();
  const [active, setActive] = useState<number | null>(null);
  const max = criterion.levels.length;
  const xs = trendPositions(points.map((point) => point.date)).map((position) => position * 100);
  // Half a band of air above the top level and below the first.
  const y = (level: number) => ((max - level + 0.5) / max) * 100;
  const height = max * 44;
  const label = (level: number) => criterion.levels[level - 1]?.label ?? "";
  const shown = active === null ? null : points[active];
  return (
    <figure className="min-w-0">
      <figcaption className="text-sm font-semibold text-ink-900">{criterion.name}</figcaption>
      <div className="mt-3 flex gap-4">
        <div aria-hidden className="relative w-24 shrink-0" style={{ height }}>
          {criterion.levels.map((level, index) => (
            <span key={index} className="absolute right-0 max-w-full -translate-y-1/2 truncate text-xs text-ink-500" style={{ top: `${y(index + 1)}%` }}>{level.label}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1 px-3">
          <div className="relative" style={{ height }} onPointerLeave={() => setActive(null)}>
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
              {criterion.levels.map((_, index) => <line key={index} x1="-3" x2="103" y1={y(index + 1)} y2={y(index + 1)} className="stroke-border-default" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
              {active !== null && <line x1={xs[active]} x2={xs[active]} y1="0" y2="100" className="stroke-border-strong" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
              <polyline fill="none" points={points.map((point, index) => `${xs[index]},${y(point.level)}`).join(" ")} className="stroke-brand-600" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {points.map((point, index) => (
              <button key={point.id} type="button" onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}
                aria-label={m("trends.point", { date: formatDate(point.date, locale), level: label(point.level), context: point.context })}
                className="group absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none" style={{ left: `${xs[index]}%`, top: `${y(point.level)}%` }}>
                <span className="h-2.5 w-2.5 rounded-full bg-brand-600 ring-2 ring-surface transition-transform group-hover:scale-125 motion-reduce:transition-none" />
              </button>
            ))}
            {shown && active !== null && (
              <div aria-hidden className={`pointer-events-none absolute z-10 w-52 rounded-xl border border-border-default bg-surface p-3 text-xs shadow-lg ${xs[active] > 50 ? "-translate-x-full" : ""}`}
                style={{ left: `calc(${xs[active]}% ${xs[active] > 50 ? "- 16px" : "+ 16px"})`, top: 0 }}>
                <p className="text-sm font-semibold text-ink-900">{label(shown.level)}</p>
                <p className="mt-0.5 text-ink-500">{formatDate(shown.date, locale)}</p>
                <p className="mt-1.5 text-ink-600">{shown.context}</p>
                <p className="text-ink-600">{shown.conditions}</p>
              </div>
            )}
          </div>
          <div className="mt-1 flex justify-between gap-3 text-xs text-ink-500">
            <span>{formatDate(points[0].date, locale)}</span>
            <span>{formatDate(points[points.length - 1].date, locale)}</span>
          </div>
        </div>
      </div>
      <details className="mt-2">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded text-sm font-semibold text-brand-700">{m("trends.table")}</summary>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{m("trends.caption", { name: criterion.name })}</caption>
            <thead><tr className="border-b border-border-default text-ink-500">{["date", "level", "context", "conditions"].map((key) => <th key={key} scope="col" className="py-2 pr-4 font-medium">{m(`trends.${key}`)}</th>)}</tr></thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.id} className="border-b border-border-default align-top text-ink-700 last:border-0">
                  <td className="py-2 pr-4 whitespace-nowrap">{formatDate(point.date, locale)}</td><td className="py-2 pr-4">{label(point.level)}</td><td className="py-2 pr-4">{point.context}</td><td className="py-2">{point.conditions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
