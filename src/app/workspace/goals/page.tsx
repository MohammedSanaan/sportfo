import type { Metadata } from "next";
import { HandHeart, Target } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { completeGoalAction, deletePlanItemAction, markNeedMetAction } from "@/features/member-profile/actions";
import { ActionButton } from "@/features/member-profile/components/ActionButton";
import { GoalDialog, NeedDialog } from "@/features/member-profile/components/PlanDialogs";
import { ProgressBar } from "@/features/member-profile/components/ProgressBar";
import { TrainingForm } from "@/features/member-profile/components/TrainingForm";
import { mayBeVisible } from "@/features/member-profile/consent";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";

export const metadata: Metadata = { title: "Goals and needs | SportFo" };

export default async function GoalsPage({ searchParams }: PageProps<"/workspace/goals">) {
  const { user, access, supabase } = await requireUser("/workspace/goals");
  const { t, locale } = await getServerTranslations();
  const g = (key: string, vars?: Record<string, string>) => t(`profileModule.goals.${key}`, vars);
  const requested = (await searchParams).tab;
  const tab = requested === "needs" || requested === "training" ? requested : "goals";
  const [goals, needs, preferences, visible] = await Promise.all([
    supabase.from("goals").select("*").eq("user_id", user.id).order("status").order("target_date", { nullsFirst: false }).limit(200),
    supabase.from("support_needs").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("training_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    mayBeVisible(supabase, user.id, access),
  ]);
  const active = { goals, needs, training: preferences }[tab];
  if (active.error) console.error("goals page failed:", active.error);
  const today = todayInIndia();
  // Open items first; within a status the query already ordered them.
  const rank = (status: string) => ["active", "open", "paused", "completed", "met", "closed"].indexOf(status);
  const byStatus = <T extends { status: string }>(rows: T[] | null) => [...(rows ?? [])].sort((a, b) => rank(a.status) - rank(b.status));
  const goalRows = byStatus(goals.data);
  const needRows = byStatus(needs.data);
  const list = "divide-y divide-border-default rounded-2xl border border-border-default bg-surface";

  return (
    <>
      <PageHeader title={g("title")} description={g("description")}
        actions={tab === "goals" && goalRows.length > 0 ? <GoalDialog variant="primary" /> : tab === "needs" && needRows.length > 0 ? <NeedDialog variant="primary" needsConsent={!visible} /> : null} />
      <TabLinks label={g("tabs")} tabs={[
        { href: "/workspace/goals", label: g("tabGoals"), active: tab === "goals", count: goalRows.filter((goal) => goal.status === "active").length },
        { href: "/workspace/goals?tab=needs", label: g("tabNeeds"), active: tab === "needs", count: needRows.filter((need) => need.status === "open").length },
        { href: "/workspace/goals?tab=training", label: g("tabTraining"), active: tab === "training" },
      ]} />
      {active.error ? (
        <Panel><p className="text-sm text-ink-600">{t("profileModule.loadError")}</p></Panel>
      ) : tab === "goals" ? (
        goalRows.length === 0
          ? <EmptyState icon={Target} title={g("emptyGoals")} description={g("emptyGoalsDescription")} action={<GoalDialog variant="primary" />} />
          : (
            <ul className={list}>
              {goalRows.map((goal) => {
                const open = goal.status === "active" || goal.status === "paused";
                const when = goal.status === "completed" ? g("completedOn", { date: formatDate(goal.completed_at, locale) })
                  : goal.target_date ? g(open && goal.target_date < today ? "overdue" : "by", { date: formatDate(goal.target_date, locale) }) : null;
                return (
                  <li key={goal.id} className="flex flex-col gap-4 p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-semibold break-words text-ink-900">{goal.title}</h2>
                        <p className="mt-1 text-sm text-ink-500">{[g(`categories.${goal.category}`), when].filter(Boolean).join(" · ")}</p>
                      </div>
                      {goal.status !== "active" && <StatusPill status={goal.status} label={g(`statuses.${goal.status}`)} />}
                    </div>
                    {goal.details && <p className="max-w-prose text-sm leading-relaxed break-words whitespace-pre-line text-ink-600">{goal.details}</p>}
                    {goal.status !== "completed" && (
                      <div className="flex max-w-md items-center gap-4">
                        <ProgressBar value={goal.progress} label={g("progressLabel", { title: goal.title })} />
                        <span className="text-sm font-medium text-ink-600 tabular-nums">{goal.progress}%</span>
                      </div>
                    )}
                    <div className="-ml-5 flex flex-wrap">
                      {open && <ActionButton action={completeGoalAction} fields={{ id: goal.id }} variant="quiet">{g("complete")}</ActionButton>}
                      <GoalDialog key={goal.updated_at} goal={goal} />
                      <ActionButton action={deletePlanItemAction} fields={{ type: "goal", id: goal.id }} variant="quiet" className="text-red-700 hover:bg-red-50" confirm={g("deleteGoal")}>{t("profileModule.delete")}</ActionButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
      ) : tab === "needs" ? (
        needRows.length === 0
          ? <EmptyState icon={HandHeart} title={g("emptyNeeds")} description={g("emptyNeedsDescription")} action={<NeedDialog variant="primary" needsConsent={!visible} />} />
          : (
            <ul className={list}>
              {needRows.map((need) => (
                <li key={need.id} className="flex flex-col gap-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-semibold break-words text-ink-900">{need.title}</h2>
                      <p className="mt-1 text-sm text-ink-500">
                        {[g(`needCategories.${need.category}`), need.amount_inr && formatInr(need.amount_inr), g(need.visibility === "sponsors" ? "visibilitySponsors" : "visibilityPrivate")].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <StatusPill status={need.status} tone={need.status === "met" ? "success" : undefined} label={g(`needStatuses.${need.status}`)} />
                  </div>
                  {need.details && <p className="max-w-prose text-sm leading-relaxed break-words whitespace-pre-line text-ink-600">{need.details}</p>}
                  <div className="-ml-5 flex flex-wrap">
                    {need.status === "open" && <ActionButton action={markNeedMetAction} fields={{ id: need.id }} variant="quiet">{g("markMet")}</ActionButton>}
                    <NeedDialog key={need.updated_at} need={need} needsConsent={!visible} />
                    <ActionButton action={deletePlanItemAction} fields={{ type: "need", id: need.id }} variant="quiet" className="text-red-700 hover:bg-red-50" confirm={g("deleteNeed")}>{t("profileModule.delete")}</ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          )
      ) : (
        <Panel title={g("trainingTitle")} description={g("trainingDescription")}><TrainingForm preferences={preferences.data} /></Panel>
      )}
    </>
  );
}
