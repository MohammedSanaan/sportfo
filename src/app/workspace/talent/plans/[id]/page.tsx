import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { AddMilestone, MilestoneButtons, PlanStatusButtons, ReviewPlan } from "@/features/talent/components/PlanForms";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Development plan | SportFo" };

// What each side may do next; set_talent_milestone_status() has the last word.
const COACH_MOVES: Record<string, string[]> = { suggested: ["planned", "dropped"], planned: ["in_progress", "dropped"], in_progress: ["done", "dropped"], done: ["confirmed", "in_progress"] };
const ATHLETE_MOVES: Record<string, string[]> = { planned: ["in_progress"], in_progress: ["done", "planned"] };
const TONES = { suggested: "warning", planned: "neutral", in_progress: "info", done: "info", confirmed: "success", dropped: "neutral" } as const;

export default async function PlanPage({ params }: PageProps<"/workspace/talent/plans/[id]">) {
  const { id } = await params;
  const { user, supabase } = await requireUser(`/workspace/talent/plans/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { m, locale } = await getTalentStrings();
  const { data: plan, error } = await supabase.from("talent_development_plans").select("*, organisations(name)").eq("id", id).maybeSingle();
  if (error) throw new Error(`Loading plan failed: ${error.message}`);
  if (!plan) notFound();
  const [milestones, reviews, guardian] = await Promise.all([
    supabase.from("talent_plan_milestones").select("*").eq("plan_id", id).order("due_on", { nullsFirst: false }).order("created_at"),
    supabase.from("talent_plan_reviews").select("*").eq("plan_id", id).order("created_at", { ascending: false }).limit(50),
    supabase.from("guardian_links").select("id").eq("guardian_user_id", user.id).eq("child_user_id", plan.athlete_user_id).eq("status", "verified").maybeSingle(),
  ]);
  for (const result of [milestones, reviews, guardian]) if (result.error) console.error("load plan details failed:", result.error);
  const people = await getMemberCards(supabase, [plan.athlete_user_id, plan.coach_id]);
  const athlete = people.get(plan.athlete_user_id);
  const isCoach = plan.coach_id === user.id;
  const athleteSide = plan.athlete_user_id === user.id || Boolean(guardian.data);
  const open = plan.status === "active" || plan.status === "proposed";
  const canAgree = plan.status === "proposed" && (athlete?.isJunior ? Boolean(guardian.data) : plan.athlete_user_id === user.id);
  const today = todayInIndia();
  const moves = isCoach ? COACH_MOVES : athleteSide ? ATHLETE_MOVES : {};
  const end = { status: "ended", label: m("plan.end"), variant: "danger" as const, confirm: m("plan.endConfirm") };
  return (
    <>
      <PageHeader title={plan.title} back={{ href: "/workspace/talent/plans", label: m("plan.listTitle") }}
        description={[m("plan.between", { athlete: athlete?.displayName ?? m("person"), coach: people.get(plan.coach_id)?.displayName ?? m("person") }), plan.organisations?.name, plan.sport].filter(Boolean).join(" · ")}
        actions={isCoach && plan.status === "active" ? <ReviewPlan planId={id} today={today} /> : undefined} />
      <div className="flex max-w-4xl flex-col gap-6">
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status={plan.status} tone={plan.status === "active" || plan.status === "completed" ? "success" : plan.status === "proposed" ? "warning" : "neutral"} label={m(`plan.statuses.${plan.status}`)} />
          {plan.review_on && open && <span className="text-sm text-ink-600">{m("plan.reviewDue", { date: formatDate(plan.review_on, locale) })}</span>}
        </div>
        {plan.status === "proposed" && (
          <Panel title={m("plan.proposal")} description={m(canAgree ? "plan.agreeHint" : athlete?.isJunior ? "plan.waitingGuardian" : "plan.waitingAthlete")}>
            {athleteSide && <PlanStatusButtons planId={id} actions={[...(canAgree ? [{ status: "active", label: m("plan.agree"), variant: "primary" as const }] : []), { status: "declined", label: m("plan.decline") }]} />}
          </Panel>
        )}
        {plan.summary && <Panel title={m("plan.summary")}><p className="text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{plan.summary}</p></Panel>}
        <Panel title={m("plan.milestones")} description={m("plan.milestonesHint")} action={open && (isCoach || athleteSide) ? <AddMilestone planId={id} isCoach={isCoach} today={today} /> : undefined}>
          {milestones.data?.length ? (
            <ul className="divide-y divide-border-default border-t border-border-default">
              {milestones.data.map((item) => (
                <li key={item.id} className="flex flex-col gap-1 py-4 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium break-words text-ink-900">{item.title}</p>
                    {item.detail && <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-line text-ink-600">{item.detail}</p>}
                    <p className="mt-1.5 flex flex-wrap items-center gap-3 text-sm text-ink-500"><StatusPill status={item.status} tone={TONES[item.status as keyof typeof TONES]} label={m(`plan.milestoneStatuses.${item.status}`)} />{item.due_on && m("plan.by", { date: formatDate(item.due_on, locale) })}</p>
                  </div>
                  {plan.status === "active" && <MilestoneButtons milestoneId={item.id} title={item.title} actions={moves[item.status] ?? []} />}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-500">{m("plan.noMilestones")}</p>}
        </Panel>
        {(reviews.data?.length ?? 0) > 0 && (
          <Panel title={m("plan.reviews")}>
            <ul className="divide-y divide-border-default">{reviews.data?.map((review) => (
              <li key={review.id} className="py-4 first:pt-0 last:pb-0"><p className="text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{review.note}</p><p className="mt-1 text-sm text-ink-500">{formatDate(review.created_at, locale)}</p></li>
            ))}</ul>
          </Panel>
        )}
        {(isCoach || athleteSide) && (plan.status === "active" || (plan.status === "proposed" && isCoach)) && <PlanStatusButtons planId={id} actions={[...(isCoach && plan.status === "active" ? [{ status: "completed", label: m("plan.complete"), confirm: m("plan.completeConfirm") }] : []), end]} />}
      </div>
    </>
  );
}
