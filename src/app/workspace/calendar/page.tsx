import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { buttonClass } from "@/components/workspace/button-class";
import { ENTRY_TYPES, getCalendarPeople, timeLabel, TYPE_DOT } from "@/features/calendar/entries";
import { addDays, dayRangeToIso, groupByDay, monthWeeks, parseMonth, shiftMonth } from "@/features/calendar/month";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { cn } from "@/lib/cn";
import { formatDate, todayInIndia } from "@/lib/format-date";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: t("calendarModule.metaTitle") };
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const NAV = "flex h-11 w-11 items-center justify-center rounded-xl text-ink-600 hover:bg-surface-muted";

export default async function CalendarPage({ searchParams }: PageProps<"/workspace/calendar">) {
  const { user, supabase } = await requireUser("/workspace/calendar");
  const [{ t, locale }, params] = await Promise.all([getServerTranslations(), searchParams]);
  const today = todayInIndia();
  const month = parseMonth(first(params.month), today);
  const type = ENTRY_TYPES.find((value) => value === first(params.type));
  // Without a choice, wide screens get the grid and phones get the list.
  const view = first(params.view) === "agenda" ? "agenda" : undefined;
  const { people, person } = await getCalendarPeople(user.id, first(params.person));
  const isMine = person.id === user.id;

  const weeks = monthWeeks(month);
  const from = weeks[0][0];
  const to = weeks[weeks.length - 1][6];
  const range = dayRangeToIso(from, addDays(to, 1));
  let request = supabase.from("calendar_entries").select("id, title, source_type, starts_at, ends_at, all_day, location")
    .eq("user_id", person.id).lt("starts_at", range.to).or(`ends_at.gte.${range.from},and(ends_at.is.null,starts_at.gte.${range.from})`);
  if (type) request = request.eq("source_type", type);
  const { data, error } = await request.order("starts_at").limit(1000);
  if (error) console.error("calendar entries failed:", error);
  const days = groupByDay(data ?? [], from, to);
  const monthDays = [...days].filter(([day]) => day.startsWith(month));

  const href = (change: Record<string, string | undefined>) => {
    const next = { month, type, view, person: isMine ? undefined : person.id, ...change };
    const search = new URLSearchParams(Object.entries(next).filter((pair): pair is [string, string] => Boolean(pair[1])));
    return `/workspace/calendar?${search}`;
  };
  const format = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(`${locale}-IN`, { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
  const monthName = format(`${month}-01`, { month: "long", year: "numeric" });

  return (
    <>
      <PageHeader
        title={t("calendarModule.title")}
        description={t("calendarModule.description")}
        actions={
          <>
            <a href={`/workspace/calendar/export${isMine ? "" : `?person=${person.id}`}`} download title={t("calendarModule.downloadHelp")} className={buttonClass("secondary")}>{t("calendarModule.download")}</a>
            <Link href="/workspace/calendar/new" className={buttonClass("primary")}>{t("calendarModule.add")}</Link>
          </>
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-1">
          <Link href={href({ month: shiftMonth(month, -1) })} aria-label={t("calendarModule.previousMonth")} className={cn(NAV, "-ml-3")}><ChevronLeft aria-hidden className="h-5 w-5" /></Link>
          <h2 className="min-w-40 text-center text-lg font-semibold tracking-tight">{monthName}</h2>
          <Link href={href({ month: shiftMonth(month, 1) })} aria-label={t("calendarModule.nextMonth")} className={NAV}><ChevronRight aria-hidden className="h-5 w-5" /></Link>
          {month !== today.slice(0, 7) && <Link href={href({ month: undefined })} className={buttonClass("quiet", "px-3")}>{t("calendarModule.today")}</Link>}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <form method="get" className="flex flex-1 flex-wrap items-end gap-3">
            <input type="hidden" name="month" value={month} />
            {view && <input type="hidden" name="view" value={view} />}
            {people.length > 1 && (
              <div className="min-w-36 flex-1">
                <Select id="person" name="person" defaultValue={person.id} label={t("calendarModule.person")} options={people.map((item) => ({ value: item.id, label: item.isChild ? item.name : t("calendarModule.mine") }))} />
              </div>
            )}
            <div className="min-w-36 flex-1">
              <Select id="type" name="type" defaultValue={type ?? "all"} label={t("calendarModule.type")} options={[{ value: "all", label: t("calendarModule.allTypes") }, ...ENTRY_TYPES.map((value) => ({ value, label: t(`calendarModule.types.${value}`) }))]} />
            </div>
            <button type="submit" className={buttonClass("secondary", "h-12")}>{t("calendarModule.apply")}</button>
          </form>
          <nav aria-label={t("calendarModule.view")} className="hidden h-12 rounded-xl border border-border-strong bg-surface p-0.5 lg:flex">
            {([[undefined, "month"], ["agenda", "agenda"]] as const).map(([value, label]) => (
              <Link key={label} href={href({ view: value })} aria-current={view === value ? "page" : undefined} className={cn("flex items-center rounded-[10px] px-4 text-sm font-semibold", view === value ? "bg-brand-50 text-brand-700" : "text-ink-500 hover:text-ink-900")}>
                {t(`calendarModule.${label}`)}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("calendarModule.loadError")}</p>}

      {!view && (
        <div className="hidden overflow-hidden rounded-2xl border border-border-default bg-surface lg:block">
          <table className="w-full table-fixed border-collapse">
            <caption className="sr-only">{t("calendarModule.monthTable", { month: monthName })}</caption>
            <thead>
              <tr>{weeks[0].map((day) => <th key={day} scope="col" className="border-b border-border-default py-2.5 text-xs font-semibold text-ink-500">{format(day, { weekday: "short" })}</th>)}</tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0]} className="divide-x divide-border-default border-b border-border-default last:border-b-0">
                  {week.map((day) => {
                    const entries = days.get(day) ?? [];
                    const number = Number(day.slice(8));
                    const badge = cn("flex h-8 w-8 items-center justify-center rounded-full text-sm tabular-nums", day === today ? "bg-brand-600 font-semibold text-white" : "text-ink-700");
                    return (
                      <td key={day} aria-current={day === today ? "date" : undefined} className={cn("h-28 p-1.5 align-top", !day.startsWith(month) && "bg-surface-muted")}>
                        {isMine ? <Link href={`/workspace/calendar/new?date=${day}`} aria-label={t("calendarModule.addOn", { date: formatDate(day, locale) })} className={cn(badge, day !== today && "hover:bg-brand-50")}>{number}</Link> : <span className={badge}>{number}</span>}
                        <ul className="mt-1 flex flex-col">
                          {entries.slice(0, 3).map((entry) => (
                            <li key={entry.id}>
                              <Link href={`/workspace/calendar/${entry.id}`} className="flex min-h-6 items-center gap-1.5 rounded px-1 text-xs text-ink-800 hover:bg-brand-50">
                                <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", TYPE_DOT[entry.source_type])} />
                                <span className="truncate">{entry.title}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                        {entries.length > 3 && <Link href={href({ view: "agenda", month: day.slice(0, 7) })} className="flex min-h-6 items-center px-1 text-xs font-semibold text-brand-700 hover:underline">{t("calendarModule.more", { count: entries.length - 3 })}</Link>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={cn(!view && "lg:hidden")}>
        {monthDays.length === 0 ? (
          !error && <EmptyState icon={CalendarDays} title={t(type ? "calendarModule.emptyFiltered" : "calendarModule.empty")} description={type ? undefined : t("calendarModule.emptyDescription")} />
        ) : (
          <ol className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {monthDays.map(([day, entries]) => (
              <li key={day} className="grid gap-1 p-4 sm:grid-cols-[9rem_1fr] sm:gap-6 sm:p-5">
                <h3 className={cn("py-2 text-sm font-semibold", day === today ? "text-brand-700" : "text-ink-900")}>
                  {format(day, { weekday: "short", day: "numeric", month: "short" })}{day === today && ` · ${t("calendarModule.today")}`}
                </h3>
                <ul>
                  {entries.map((entry) => (
                    <li key={entry.id}>
                      <Link href={`/workspace/calendar/${entry.id}`} className="-mx-2 flex min-h-11 items-baseline gap-3 rounded-xl px-2 py-2 text-sm hover:bg-surface-muted">
                        <span className="w-16 shrink-0 text-ink-500 tabular-nums">{timeLabel(entry, day, t("calendarModule.allDay"), locale)}</span>
                        <span className="min-w-0">
                          <span className="block font-medium break-words text-ink-900">{entry.title}</span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-ink-500">
                            <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", TYPE_DOT[entry.source_type])} />
                            {[t(`calendarModule.types.${entry.source_type}`), entry.location].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
