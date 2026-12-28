import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { getHomeData } from "@/features/home/get-home-data";
import { requireUser } from "@/lib/access/get-access";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Home | SportFo" };

function MoreLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="-my-2 inline-flex min-h-11 items-center gap-1 rounded text-sm font-semibold text-brand-700 hover:text-brand-800">
      {children}
      <ArrowRight aria-hidden className="h-4 w-4" />
    </Link>
  );
}

const ROW = "-mx-3 flex items-center gap-4 rounded-xl px-3 py-3.5";

export default async function WorkspaceHomePage() {
  const { user, access, supabase } = await requireUser("/workspace");
  const [{ t, locale }, home] = await Promise.all([getServerTranslations(), getHomeData(supabase, user.id, access)]);
  const firstName = home.name?.trim().split(/\s+/)[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={firstName ? t("workspace.home.greeting", { name: firstName }) : t("workspace.home.greetingNoName")}
        description={t("workspace.home.subtitle")}
      />

      {home.steps.length > 0 && (
        <Panel title={t("workspace.home.stepsTitle")}>
          <ol className="divide-y divide-border-default">
            {home.steps.map((step) => (
              <li key={`${step.key}-${step.href}`}>
                <Link href={step.href} className={cn(ROW, "hover:bg-surface-muted")}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink-900">{t(`workspace.home.steps.${step.key}.title`, step.vars)}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-ink-500">{t(`workspace.home.steps.${step.key}.body`, step.vars)}</span>
                  </span>
                  <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-400" />
                </Link>
              </li>
            ))}
          </ol>
        </Panel>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title={t("workspace.home.upcomingTitle")} action={<MoreLink href="/workspace/calendar">{t("workspace.home.openCalendar")}</MoreLink>}>
          {home.calendar.length === 0 ? (
            <p className="text-sm leading-relaxed text-ink-500">{t("workspace.home.upcomingEmpty")}</p>
          ) : (
            <ul className="divide-y divide-border-default">
              {home.calendar.map((entry) => {
                const body = (
                  <span className="min-w-0">
                    <span className="block font-medium break-words text-ink-900">{entry.title}</span>
                    <span className="mt-0.5 block text-sm text-ink-500">
                      {[entry.all_day ? formatDate(entry.starts_at, locale) : formatDateTime(entry.starts_at, locale), entry.location].filter(Boolean).join(", ")}
                    </span>
                  </span>
                );
                return (
                  <li key={entry.id}>
                    {entry.href ? <Link href={entry.href} className={cn(ROW, "hover:bg-surface-muted")}>{body}</Link> : <div className={ROW}>{body}</div>}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title={t("workspace.home.updatesTitle")} action={<MoreLink href="/workspace/notifications">{t("workspace.home.allUpdates")}</MoreLink>}>
          {home.updates.length === 0 ? (
            <p className="text-sm text-ink-500">{t("workspace.home.updatesEmpty")}</p>
          ) : (
            <ul className="divide-y divide-border-default">
              {home.updates.map((item) => (
                <li key={item.id}>
                  <Link href={item.href ?? "/workspace/notifications"} className={cn(ROW, "hover:bg-surface-muted")}>
                    <span className="min-w-0">
                      <span className={cn("block break-words text-ink-900", item.read_at ? "font-normal" : "font-semibold")}>{item.title}</span>
                      <span className="mt-0.5 block text-sm text-ink-500">{formatDate(item.created_at, locale)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={home.sport ? t("workspace.home.matchesTitle", { sport: home.sport }) : t("workspace.home.matchesTitleAny")}
          action={<MoreLink href="/opportunities">{t("workspace.home.allOpportunities")}</MoreLink>}
        >
          {home.open.length === 0 ? (
            <p className="text-sm leading-relaxed text-ink-500">{t("workspace.home.matchesEmpty")}</p>
          ) : (
            <ul className="divide-y divide-border-default">
              {home.open.map((item) => (
                <li key={item.id}>
                  <Link href={`/opportunities/${item.slug}`} className={cn(ROW, "hover:bg-surface-muted")}>
                    <span className="min-w-0">
                      <span className="block font-medium break-words text-ink-900">{item.title}</span>
                      <span className="mt-0.5 block text-sm text-ink-500">
                        {[item.organisations?.name, item.city, item.deadline && t("workspace.home.closes", { date: formatDate(item.deadline, locale) })].filter(Boolean).join(", ")}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {home.record && (
          <Panel title={t("workspace.home.recordTitle")} action={<MoreLink href="/workspace/journey">{t("workspace.home.openJourney")}</MoreLink>}>
            <p className="font-medium text-ink-900">{t("workspace.home.recordSummary", { achievements: home.record.achievements, verified: home.record.verified })}</p>
            <p className="mt-4 text-sm font-medium text-ink-700" id="profile-strength">{t("workspace.home.recordStrength", { percent: home.record.percent })}</p>
            <div role="progressbar" aria-labelledby="profile-strength" aria-valuenow={home.record.percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${home.record.percent}%` }} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-500">{t("workspace.home.recordNote")}</p>
          </Panel>
        )}

        {access.organisations.length > 0 && (
          <Panel title={t("workspace.home.organisationsTitle")}>
            <ul className="divide-y divide-border-default">
              {access.organisations.map((org) => (
                <li key={org.id}>
                  <Link href={`/workspace/organisations/${org.slug}`} className={cn(ROW, "justify-between hover:bg-surface-muted")}>
                    <span className="min-w-0 font-medium break-words text-ink-900">{org.name}</span>
                    <StatusPill status={org.verification_status} label={t(`workspace.status.${org.verification_status}`)} />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </div>
  );
}
