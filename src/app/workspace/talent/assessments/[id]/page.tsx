import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { AssessmentForm, CancelAssessment, ConflictForm, CorrectionDialog, ResolveConflict, ResolveCorrection } from "@/features/talent/components/AssessmentForms";
import { AssessmentView } from "@/features/talent/components/AssessmentView";
import { Facts, Prose } from "@/features/talent/components/fields";
import { readCriteria, readRatings } from "@/features/talent/rubric";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Assessment | SportFo" };

export default async function AssessmentPage({ params }: PageProps<"/workspace/talent/assessments/[id]">) {
  const { id } = await params;
  const { user, supabase } = await requireUser(`/workspace/talent/assessments/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { m, locale } = await getTalentStrings();
  const { data: item, error } = await supabase.from("talent_assessments").select("*, talent_rubric_versions(version, criteria, talent_rubrics(name)), organisations(name, slug)").eq("id", id).maybeSingle();
  if (error) throw new Error(`Loading assessment failed: ${error.message}`);
  if (!item) notFound();

  const [governs, corrections, amendment, guardian, entry] = await Promise.all([
    supabase.rpc("can_govern_talent_assessment", { p_assessment: id }),
    supabase.from("talent_correction_requests").select("*").eq("assessment_id", id).order("created_at", { ascending: false }),
    supabase.from("talent_assessments").select("id, status").eq("amends_id", id).neq("status", "cancelled").maybeSingle(),
    supabase.from("guardian_links").select("id").eq("guardian_user_id", user.id).eq("child_user_id", item.athlete_user_id).eq("status", "verified").maybeSingle(),
    supabase.from("talent_pipeline_entries").select("id").eq("id", item.entry_id).maybeSingle(),
  ]);
  for (const result of [governs, corrections, amendment, guardian, entry]) if (result.error) console.error("load assessment details failed:", result.error);

  const people = await getMemberCards(supabase, [item.athlete_user_id, item.assessor_id, item.conflict_reviewed_by]);
  const athleteName = people.get(item.athlete_user_id)?.displayName ?? m("person");
  const isAssessor = item.assessor_id === user.id;
  const isAthleteSide = item.athlete_user_id === user.id || Boolean(guardian.data);
  const canGovern = governs.data === true;
  const criteria = readCriteria(item.talent_rubric_versions?.criteria);
  const ratings = readRatings(item.ratings);
  const submitted = item.status === "submitted";
  const working = isAssessor && item.status === "assigned";
  const superseded = amendment.data?.status === "submitted";
  const openRequest = corrections.data?.find((request) => request.status === "open");
  const entryPath = item.organisations ? `/workspace/organisations/${item.organisations.slug}/talent/${item.entry_id}` : `/workspace/talent/pipeline/${item.entry_id}`;
  const back = isAthleteSide ? { href: "/workspace/talent/me/assessments", label: m("me.tabs.assessments") }
    : entry.data && !isAssessor ? { href: entryPath, label: athleteName } : { href: "/workspace/talent/assessments", label: m("tabs.assessments") };

  return (
    <>
      <PageHeader title={m("assess.of", { name: athleteName })} back={back} description={m("trends.rubric", { name: item.talent_rubric_versions?.talent_rubrics?.name ?? "", version: item.talent_rubric_versions?.version ?? 1 })}
        actions={<>
          {working && <Link prefetch={false} href={`/workspace/talent/athletes/${item.athlete_user_id}`} className={buttonClass("secondary")}>{m("pipeline.viewProfile")}</Link>}
          {submitted && isAthleteSide && !openRequest && !amendment.data && <CorrectionDialog assessmentId={id} mode="request" />}
          {submitted && isAssessor && !amendment.data && <CorrectionDialog assessmentId={id} mode="amend" />}
          {canGovern && item.status === "assigned" && <CancelAssessment assessmentId={id} />}
        </>} />

      <div className="flex max-w-4xl flex-col gap-6">
        <StatusPill status={item.status} tone={superseded || item.status === "cancelled" ? "neutral" : submitted ? "success" : "info"} label={m(superseded ? "correction.superseded" : `assess.statuses.${item.status}`)} />
        {amendment.data && (superseded || isAssessor) && <p role="status" className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900">{m(superseded ? "correction.replaced" : "correction.inProgress")} <Link href={`/workspace/talent/assessments/${amendment.data.id}`} className="font-semibold underline">{m("correction.openNew")}</Link></p>}
        {item.amends_id && <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm leading-relaxed text-brand-900">{m("correction.corrects", { reason: item.amendment_reason ?? "" })} {submitted && <Link href={`/workspace/talent/assessments/${item.amends_id}`} className="font-semibold underline">{m("correction.openOriginal")}</Link>}</p>}

        {item.conflict_status === "declared" && (
          <Panel title={m("conflict.needsDecision")} description={m(canGovern ? "conflict.decideHint" : "conflict.waiting")}>
            <Prose title={m("conflict.details")}>{item.conflict_details}</Prose>
            {canGovern && <ResolveConflict assessmentId={id} />}
          </Panel>
        )}
        {canGovern && openRequest && (
          <Panel title={m("correction.open")} description={m("correction.decideHint")}>
            <Prose title={m("correction.athleteSays")}>{openRequest.reason}</Prose>
            <ResolveCorrection requestId={openRequest.id} />
          </Panel>
        )}

        {working && item.conflict_status === "undeclared" && <Panel title={m("conflict.title")} description={m("conflict.hint")}><ConflictForm assessmentId={id} /></Panel>}
        {working && item.conflict_status !== "undeclared" && item.conflict_status !== "declared" && (
          <Panel title={m("assess.form")} description={m("assess.formHint")}><AssessmentForm id={id} today={todayInIndia()} criteria={criteria} ratings={ratings} values={item} /></Panel>
        )}
        {!working && !submitted && <Panel><p className="text-[15px] leading-relaxed text-ink-600">{m(item.status === "cancelled" ? "assess.wasCancelled" : "assess.waiting", { date: formatDate(item.due_on, locale) || m("assess.noDue") })}</p></Panel>}

        {submitted && (
          <>
            <Panel title={m("assess.about")} description={m("assess.opinionHint")}>
              <Facts items={[
                { label: m("assess.assessor"), value: (item.assessor_id && people.get(item.assessor_id)?.displayName) || m("assess.formerAssessor") },
                { label: m("assess.organisation"), value: item.organisations?.name },
                { label: m("assess.assessedOn"), value: formatDate(item.assessed_on, locale) },
                { label: m("assess.submittedOn"), value: formatDateTime(item.submitted_at, locale) },
                { label: m("assess.context"), value: item.context },
                { label: m("assess.conditions"), value: item.conditions },
                { label: m("conflict.title"), value: item.conflict_status === "acknowledged" ? m("conflict.disclosed", { details: item.conflict_details ?? "", note: item.conflict_review_note ?? "" }) : m("conflict.noneDeclared") },
              ]} />
            </Panel>
            <Panel title={m("assess.findings")}><AssessmentView m={m} criteria={criteria} ratings={ratings} observations={item.observations} evidence={item.evidence} limitations={item.limitations} /></Panel>
            {item.recommendation && <Panel title={m("assess.recommendation")} description={m("profile.recommended.hint")}><p className="text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{item.recommendation}</p></Panel>}
          </>
        )}

        {(corrections.data?.length ?? 0) > 0 && !(canGovern && openRequest && corrections.data?.length === 1) && (
          <Panel title={m("correction.history")}>
            <ul className="divide-y divide-border-default">
              {corrections.data?.map((request) => (
                <li key={request.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-ink-500">{formatDate(request.created_at, locale)}</p><StatusPill status={request.status} label={m(`correction.statuses.${request.status}`)} /></div>
                  <p className="text-[15px] leading-relaxed break-words text-ink-700">{request.reason}</p>
                  {request.response && <p className="text-[15px] leading-relaxed break-words text-ink-700"><span className="font-semibold text-ink-900">{m("correction.reply")}</span> {request.response}</p>}
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}
