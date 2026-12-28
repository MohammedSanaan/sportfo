import Link from "next/link";
import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";
import type { Stage } from "../constants";
import { loadTrendAssessments } from "../data";
import { groupTrends } from "../rubric";
import { getTalentStrings } from "../strings-server";
import { AssignAssessment, CancelInvitation, InviteDialog, MoveEntry, NoteForm } from "./PipelineForms";
import { TrendCharts } from "./TrendCharts";

interface EntryDetailProps { supabase: SupabaseClient<Database>; userId: string; entryId: string; basePath: string; org?: { id: string; slug: string }; canManage: boolean; canCoach: boolean }

export async function EntryDetail({ supabase, userId, entryId, basePath, org, canManage, canCoach }: EntryDetailProps) {
  if (!/^[0-9a-f-]{36}$/i.test(entryId)) notFound();
  const { t, m, locale } = await getTalentStrings();
  let query = supabase.from("talent_pipeline_entries").select("*").eq("id", entryId);
  query = org ? query.eq("org_id", org.id) : query.is("org_id", null);
  const { data: entry, error } = await query.maybeSingle();
  if (error) throw new Error(`Loading pipeline entry failed: ${error.message}`);
  if (!entry) notFound();

  let rubricQuery = supabase.from("talent_rubrics").select("id, name").eq("status", "active").eq("sport", entry.sport).order("name");
  rubricQuery = org ? rubricQuery.eq("org_id", org.id) : rubricQuery.eq("owner_id", userId);
  const [invitations, assessments, events, plans, rubrics, assessors, trends] = await Promise.all([
    supabase.from("talent_invitations").select("*").eq("entry_id", entry.id).order("created_at", { ascending: false }),
    supabase.from("talent_assessments").select("id, status, conflict_status, assessor_id, assessed_on, due_on, amends_id, talent_rubric_versions(version, talent_rubrics(name))").eq("entry_id", entry.id).neq("status", "cancelled").order("created_at", { ascending: false }),
    supabase.from("talent_pipeline_events").select("*").eq("entry_id", entry.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100),
    supabase.from("talent_development_plans").select("id, title, status, review_on").eq("athlete_user_id", entry.athlete_user_id).order("created_at", { ascending: false }),
    rubricQuery,
    org && canManage ? supabase.rpc("list_talent_assessors", { p_org: org.id }) : Promise.resolve({ data: [] as string[], error: null }),
    loadTrendAssessments(supabase, entry.athlete_user_id, entry.id),
  ]);
  for (const result of [invitations, assessments, events, plans, rubrics, assessors]) if (result.error) console.error("load entry details failed:", result.error);

  const people = await getMemberCards(supabase, [entry.athlete_user_id, ...(events.data ?? []).map((event) => event.actor_id), ...(assessments.data ?? []).map((item) => item.assessor_id), ...(assessors.data ?? [])]);
  const athlete = people.get(entry.athlete_user_id);
  const name = athlete?.displayName ?? m("person");
  const nameOf = (id: string | null) => (id && people.get(id)?.displayName) || m("person");
  const invitation = invitations.data?.[0];
  const openInvitation = invitation?.status === "pending" || invitation?.status === "accepted" ? invitation.status : null;
  const submitted = (assessments.data ?? []).some((item) => item.status === "submitted");
  const superseded = new Set((assessments.data ?? []).filter((item) => item.status === "submitted").map((item) => item.amends_id));
  const isOpen = entry.stage !== "outcome";
  const today = todayInIndia();
  const invitable = canManage && !openInvitation && ["shortlisted", "invited"].includes(entry.stage);
  const trendGroups = groupTrends(trends);
  const profileHref = `/workspace/talent/athletes/${entry.athlete_user_id}?${new URLSearchParams({ purpose: entry.purpose, ...(org ? { as: org.slug } : {}) })}`;
  const rubricOptions = (rubrics.data ?? []).map((rubric) => ({ value: rubric.id, label: rubric.name }));

  return (
    <>
      <PageHeader title={name} description={`${entry.sport} · ${m(`purposes.${entry.purpose}`)}`} back={{ href: basePath, label: m("tabs.pipeline") }}
        actions={<>
          <Link prefetch={false} href={profileHref} className={buttonClass("secondary")}>{m("pipeline.viewProfile")}</Link>
          {canManage && isOpen && <MoveEntry entryId={entry.id} name={name} stage={entry.stage as Stage} hasSubmittedAssessment={submitted} openInvitation={openInvitation} />}
          {invitable && <InviteDialog entryId={entry.id} isJunior={athlete?.isJunior ?? false} today={today} />}
        </>} />
      <StatusPill status={entry.stage} tone={entry.outcome === "selected" ? "success" : isOpen ? "info" : "neutral"} label={entry.outcome ? m(`outcomes.${entry.outcome}`) : m(`stages.${entry.stage}`)} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {invitation && (
            <Panel title={m("invite.panel")} action={<StatusPill status={invitation.status} label={t(`workspace.status.${invitation.status}`)} />}>
              <p className="text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{invitation.message}</p>
              <p className="mt-3 text-sm text-ink-500">
                {invitation.trial_at ? m("invite.trialLine", { date: formatDateTime(invitation.trial_at, locale), place: invitation.trial_location ?? "" }) : m("invite.noTrial")}
                {invitation.status === "pending" && ` ${m("invite.replyBy", { date: formatDate(invitation.respond_by, locale) })}`}
              </p>
              {invitation.response_note && <p className="mt-3 text-sm leading-relaxed break-words text-ink-700">{m("invite.note", { note: invitation.response_note })}</p>}
              {athlete?.isJunior && invitation.status === "pending" && <p className="mt-3 text-sm text-ink-600">{m("invite.juniorStatus", { athlete: m(invitation.athlete_accepted_at ? "invite.yes" : "invite.notYet"), guardian: m(invitation.guardian_approved_at ? "invite.yes" : "invite.notYet") })}</p>}
              {(openInvitation && isOpen) || invitation.status === "accepted" ? (
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {invitation.status === "accepted" && invitation.invited_by === userId && <Link href={`/workspace/messages/new?to=${athlete?.isJunior ? invitation.guardian_id : entry.athlete_user_id}&type=talent&id=${invitation.id}`} className={buttonClass("secondary")}>{m(athlete?.isJunior ? "invite.messageGuardian" : "invite.messageAthlete")}</Link>}
                  {canManage && openInvitation && isOpen && <CancelInvitation invitationId={invitation.id} />}
                </div>
              ) : null}
            </Panel>
          )}

          <Panel title={m("assess.panel")} description={m("assess.panelHint")}
            action={canManage && isOpen && rubricOptions.length > 0 ? <AssignAssessment entryId={entry.id} today={today} rubrics={rubricOptions} assessors={(assessors.data ?? []).filter((id) => id !== entry.athlete_user_id).map((id) => ({ value: id, label: nameOf(id) }))} /> : undefined}>
            {assessments.data?.length ? (
              <ul className="divide-y divide-border-default border-t border-border-default">
                {assessments.data.map((item) => (
                  <li key={item.id}>
                    <Link href={`/workspace/talent/assessments/${item.id}`} className="-mx-2 flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 hover:bg-surface-muted">
                      <span className="min-w-0"><span className="block text-[15px] font-medium text-ink-900">{m("trends.rubric", { name: item.talent_rubric_versions?.talent_rubrics?.name ?? "", version: item.talent_rubric_versions?.version ?? 1 })}</span>
                        <span className="text-sm text-ink-500">{[nameOf(item.assessor_id), item.assessed_on ? formatDate(item.assessed_on, locale) : item.due_on && m("assess.due", { date: formatDate(item.due_on, locale) }), item.amends_id && m("correction.isAmendment")].filter(Boolean).join(" · ")}</span></span>
                      <StatusPill status={item.status} tone={item.conflict_status === "declared" ? "warning" : superseded.has(item.id) ? "neutral" : item.status === "submitted" ? "success" : "info"}
                        label={m(item.conflict_status === "declared" ? "conflict.needsDecision" : superseded.has(item.id) ? "correction.superseded" : `assess.statuses.${item.status}`)} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-500">{m("assess.none")}</p>}
            {canManage && isOpen && !rubricOptions.length && (
              <p className="mt-4 text-sm text-ink-600">{m("assess.needRubric", { sport: entry.sport })} <Link href={`${org ? basePath : "/workspace/talent"}/rubrics/new`} className="font-semibold text-brand-700 hover:underline">{m("rubric.create")}</Link></p>
            )}
          </Panel>

          {trendGroups.length > 0 && <Panel title={m("trends.title")} description={m("trends.hint")}><TrendCharts groups={trendGroups} /></Panel>}

          {(plans.data?.length || invitation?.status === "accepted") && (
            <Panel title={m("plan.panel")} action={canCoach && invitation?.status === "accepted" ? <Link href={`/workspace/talent/plans/new?entry=${entry.id}`} className={buttonClass("secondary")}>{m("plan.new")}</Link> : undefined}>
              {plans.data?.length ? (
                <ul className="divide-y divide-border-default">{plans.data.map((plan) => (
                  <li key={plan.id}><Link href={`/workspace/talent/plans/${plan.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-2.5 text-[15px] font-medium text-ink-900 hover:text-brand-700">{plan.title}<StatusPill status={plan.status} tone={plan.status === "active" ? "success" : "neutral"} label={m(`plan.statuses.${plan.status}`)} /></Link></li>
                ))}</ul>
              ) : <p className="text-sm text-ink-500">{m("plan.none")}</p>}
            </Panel>
          )}
        </div>

        <Panel title={m("pipeline.history")}>
          <NoteForm entryId={entry.id} />
          <ol className="mt-6 flex flex-col gap-5 border-t border-border-default pt-6">
            {(events.data ?? []).map((event) => (
              <li key={event.id} className="text-sm">
                {event.kind === "stage" && <p className="font-semibold text-ink-900">{event.from_stage ? m("pipeline.movedLine", { from: m(`stages.${event.from_stage}`), to: m(`stages.${event.to_stage}`) }) : m("pipeline.addedLine")}</p>}
                {event.note && <p className={event.kind === "invitation" || event.kind === "assessment" ? "font-semibold text-ink-900" : "mt-0.5 leading-relaxed break-words whitespace-pre-line text-ink-700"}>{event.note}</p>}
                <p className="mt-0.5 text-ink-500">{nameOf(event.actor_id)} · {formatDateTime(event.created_at, locale)}</p>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </>
  );
}
