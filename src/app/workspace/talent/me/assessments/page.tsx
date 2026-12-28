import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { AthleteTabs } from "@/features/talent/components/Tabs";
import { TrendCharts } from "@/features/talent/components/TrendCharts";
import { loadTalentPeople, loadTrendAssessments } from "@/features/talent/data";
import { groupTrends } from "@/features/talent/rubric";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Assessments about you | SportFo" };

export default async function MyAssessmentsPage() {
  const { user, access, supabase } = await requireUser("/workspace/talent/me/assessments");
  const { m, locale } = await getTalentStrings();
  const ids = await loadTalentPeople(supabase, user.id, access);
  const [people, ...lists] = await Promise.all([getMemberCards(supabase, ids), ...ids.map((id) => loadTrendAssessments(supabase, id))]);
  const sections = ids.map((id, index) => ({ id, items: [...lists[index]].reverse(), groups: groupTrends(lists[index]) })).filter((section) => section.items.length);
  return (
    <>
      <PageHeader title={m("me.assessmentsTitle")} description={m("me.assessmentsHint")} />
      <AthleteTabs active="assessments" m={m} />
      {!sections.length ? <EmptyState icon={ClipboardCheck} title={m("me.noAssessments")} description={m("me.noAssessmentsHint")} /> : sections.map(({ id, items, groups }) => {
        const superseded = new Set(items.map((item) => item.amendsId));
        return (
          <div key={id} className="flex flex-col gap-6">
            {id !== user.id && <h2 className="text-lg font-semibold tracking-tight text-ink-900">{people.get(id)?.displayName}</h2>}
            {groups.length > 0 && <Panel title={m("trends.title")} description={m("trends.hint")}><TrendCharts groups={groups} /></Panel>}
            <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={`/workspace/talent/assessments/${item.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted">
                    <span><span className="block text-[15px] font-semibold text-ink-900">{m("trends.rubric", { name: item.rubricName, version: item.version })}</span><span className="text-sm text-ink-500">{[formatDate(item.assessedOn, locale), item.context].filter(Boolean).join(" · ")}</span></span>
                    {superseded.has(item.id) ? <StatusPill status="archived" label={m("correction.superseded")} /> : item.amendsId && <StatusPill status="info" tone="info" label={m("correction.isAmendment")} />}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}
