import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { AssignmentForm } from "@/features/admin-console/components/AssignmentForm";
import { Facts, LoadError } from "@/features/admin-console/components/Facts";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { VerificationDecision } from "@/features/admin-console/components/VerificationDecision";
import { durationText } from "@/features/admin-console/format";
import { requireStaff } from "@/features/admin-console/guard";
import { getOperations } from "@/features/admin-console/operations";
import { isUuid } from "@/features/admin-console/query";
import { registrationLabel } from "@/features/admin-console/registration-label";
import { claimLabelKey, hoursSince, OPEN_STATUSES } from "@/features/verification/claims";
import { EvidenceList } from "@/features/verification/components/EvidenceList";
import { Timeline } from "@/features/verification/components/Timeline";
import { getEvidenceFiles } from "@/features/verification/evidence";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Review a request | SportFo" };

interface Subject {
  name: string | null; sportfo_id: string | null; date_of_birth: string | null; is_minor: boolean; member_since: string; registrations: string[]; earlier_requests: number;
  guardian: { child_name: string | null; guardian_name: string | null; relationship: string; child_date_of_birth: string | null } | null;
  organisation: Record<"id" | "name" | "slug" | "kind", string> & Record<"city" | "state" | "website" | "representative_name" | "representative_role" | "contact_email" | "contact_phone" | "registration_number" | "address", string | null> | null;
}

export default async function VerificationReviewPage({ params }: PageProps<"/admin/verification/[id]">) {
  const { id } = await params;
  const [{ user, supabase, allowed }, { t, locale }] = await Promise.all([requireStaff(`/admin/verification/${id}`, "reviewer"), getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  if (!isUuid(id)) notFound();
  const { data: request, error } = await supabase
    .from("verification_requests").select("*, verification_events(id, actor_id, from_status, to_status, note, created_at)")
    .eq("id", id).order("id", { referencedTable: "verification_events" }).maybeSingle();
  if (error) throw error;
  if (!request) notFound();
  const [subjectResult, files, cards, operations] = await Promise.all([
    supabase.rpc("verification_subject", { p_request_id: id }),
    getEvidenceFiles(supabase, request.evidence_paths),
    getMemberCards(supabase, [request.assigned_to, ...request.verification_events.map((event) => event.actor_id)]),
    getOperations(supabase),
  ]);
  if (subjectResult.error) console.error("verification_subject failed:", subjectResult.error);
  const subject = subjectResult.data as unknown as Subject | null;
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.verification.${key}`, vars);
  const isOpen = OPEN_STATUSES.includes(request.status);
  const hours = hoursSince(request.created_at);
  const isOwn = request.requester_id === user.id;
  const organisation = subject?.organisation;
  const guardian = subject?.guardian;
  const mail = (email: string | null) => email && <a href={`mailto:${email}`} className="text-brand-700 hover:underline">{email}</a>;

  return (
    <>
      <PageHeader title={request.title} back={{ href: "/admin/verification", label: text("title") }} />
      <div className="-mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-500">
        <StatusPill status={request.status} label={t(`workspace.status.${request.status}`)} />
        <span>{t(claimLabelKey(request.subject_type, request.subject_id))}</span>
        <span>{t("verificationModule.submittedOn", { date: formatDate(request.created_at, locale) })}</span>
        {isOpen && request.status !== "clarification" && hours > (operations?.sla.verification_days ?? 3) * 24 && (
          <StatusPill status="overdue" tone="danger" label={`${t("adminModule.overdue")}, ${durationText(hours, t)}`} />
        )}
        {request.status === "verified" && request.expires_at && <span>{t("verificationModule.validUntil", { date: formatDate(request.expires_at, locale) })}</span>}
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Panel title={text("detail.evidence")} description={text("detail.evidenceNote")}><EvidenceList files={files} preview /></Panel>
          {request.statement && (
            <Panel title={text("detail.statement")}><p className="max-w-prose text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{request.statement}</p></Panel>
          )}
          <Panel title={text("detail.history")}>
            <Timeline
              events={request.verification_events.map((event) => ({
                ...event,
                actor: event.actor_id === null ? t("adminModule.audit.system")
                  : event.actor_id === request.requester_id ? (subject?.name ?? t("adminModule.someone")) : (cards.get(event.actor_id)?.displayName ?? t("adminModule.someone")),
              }))}
            />
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-5 max-xl:order-first">
          {!subject ? <LoadError message={t("adminModule.loadError")} /> : (
            <Panel title={text("detail.member")}>
              <Facts
                items={[
                  [text("detail.name"), subject.name], [text("detail.sportfoId"), subject.sportfo_id],
                  [text("detail.dateOfBirth"), subject.date_of_birth && `${formatDate(subject.date_of_birth, locale)}${subject.is_minor ? ` (${text("detail.under18")})` : ""}`],
                  [text("detail.memberSince"), formatDate(subject.member_since, locale)],
                  [text("detail.registrations"), subject.registrations.map((type) => registrationLabel(type, t)).join(", ")],
                  [text("detail.earlier"), subject.earlier_requests || null],
                ]}
              />
            </Panel>
          )}
          {guardian && (
            <Panel title={text("detail.guardian")}>
              <Facts items={[[text("detail.child"), guardian.child_name], [text("detail.childDob"), formatDate(guardian.child_date_of_birth, locale)], [text("detail.relationship"), text(`detail.relationships.${guardian.relationship}`)]]} />
            </Panel>
          )}
          {organisation && (
            <Panel title={text("detail.organisation")}>
              <Facts
                items={[
                  [text("detail.name"), organisation.name], [text("detail.kind"), t(`organisationsModule.kinds.${organisation.kind}`).startsWith("organisationsModule") ? organisation.kind : t(`organisationsModule.kinds.${organisation.kind}`)],
                  [text("detail.location"), [organisation.city, organisation.state].filter(Boolean).join(", ")],
                  [text("detail.website"), organisation.website && <a href={organisation.website} target="_blank" rel="noopener noreferrer" className="break-all text-brand-700 hover:underline">{organisation.website}</a>],
                  [text("detail.registrationNumber"), organisation.registration_number],
                  [text("detail.representative"), [organisation.representative_name, organisation.representative_role].filter(Boolean).join(", ")],
                  [text("detail.email"), mail(organisation.contact_email)], [text("detail.phone"), organisation.contact_phone], [text("detail.address"), organisation.address],
                ]}
              />
            </Panel>
          )}
          {isOwn ? <Panel title={text("detail.decision")}><p className="text-sm leading-relaxed text-ink-600">{text("decide.own")}</p></Panel> : (
            <>
              {isOpen && (
                <Panel title={text("detail.assignment")}>
                  <AssignmentForm kind="verification" id={id} isMine={request.assigned_to === user.id} assignee={request.assigned_to ? (cards.get(request.assigned_to)?.displayName ?? t("adminModule.someone")) : null} />
                </Panel>
              )}
              <Panel title={text("detail.decision")}>
                {isOpen || request.status === "verified"
                  ? <VerificationDecision key={request.status} id={id} status={request.status} today={todayInIndia()} />
                  : <p className="text-sm text-ink-600">{text("decide.closed")}</p>}
              </Panel>
            </>
          )}
        </div>
      </div>
    </>
  );
}
