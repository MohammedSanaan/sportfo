import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { Pager } from "@/features/talent/components/Pager";
import { AthleteTabs, ScoutTabs } from "@/features/talent/components/Tabs";
import { PAGE_SIZE, pageNumber } from "@/features/talent/constants";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Development plans | SportFo" };

export default async function PlansPage({ searchParams }: PageProps<"/workspace/talent/plans">) {
  const { access, supabase } = await requireUser("/workspace/talent/plans");
  const { m, locale } = await getTalentStrings();
  const page = pageNumber((await searchParams).page);
  const { data, error, count } = await supabase.from("talent_development_plans").select("*", { count: "exact" }).order("updated_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) console.error("load plans failed:", error);
  const people = await getMemberCards(supabase, (data ?? []).flatMap((plan) => [plan.athlete_user_id, plan.coach_id]));
  const athleteSide = access.registrations.includes("athlete") || access.children > 0;
  return (
    <>
      <PageHeader title={m("plan.listTitle")} description={m("plan.listHint")} />
      {athleteSide ? <AthleteTabs active="plans" m={m} /> : <ScoutTabs active="plans" access={access} m={m} />}
      {error ? <p role="alert" className="text-sm text-red-700">{m("errors.load")}</p> : !data?.length ? <EmptyState icon={ListChecks} title={m("plan.empty")} description={m(athleteSide ? "plan.emptyAthlete" : "plan.emptyCoach")} /> : (
        <>
          <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {data.map((plan) => (
              <li key={plan.id}>
                <Link href={`/workspace/talent/plans/${plan.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted">
                  <span className="min-w-0"><span className="block text-[15px] font-semibold break-words text-ink-900">{plan.title}</span>
                    <span className="text-sm text-ink-500">{[m("plan.between", { athlete: people.get(plan.athlete_user_id)?.displayName ?? m("person"), coach: people.get(plan.coach_id)?.displayName ?? m("person") }), plan.review_on && plan.status === "active" && m("plan.reviewDue", { date: formatDate(plan.review_on, locale) })].filter(Boolean).join(" · ")}</span></span>
                  <StatusPill status={plan.status} tone={plan.status === "active" || plan.status === "completed" ? "success" : plan.status === "proposed" ? "warning" : "neutral"} label={m(`plan.statuses.${plan.status}`)} />
                </Link>
              </li>
            ))}
          </ul>
          <Pager page={page} total={count ?? 0} size={PAGE_SIZE} path="/workspace/talent/plans" params={{}} />
        </>
      )}
    </>
  );
}
