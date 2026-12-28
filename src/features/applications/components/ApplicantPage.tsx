import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { managePath, type PostingKind } from "@/features/opportunities/posting";
import { isUuid, POSTING_ROLES } from "@/features/opportunities/roles";
import { requireOrg } from "@/features/organisations/get-org";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { nextDecisions, type DisclosedFields } from "../status";
import { ContactButton, DecisionPanel, NoteForm } from "./DecisionPanel";
import { Disclosure } from "./Disclosure";
import { Timeline } from "./Timeline";
import { loadReadableDocuments } from "../documents";

interface ApplicantPageProps { kind: PostingKind; orgSlug: string; postingId: string; applicationId: string }

/** One applicant, as the posting team sees them: only what was disclosed. */
export async function ApplicantPage({ kind, orgSlug, postingId, applicationId }: ApplicantPageProps) {
  if (!isUuid(postingId) || !isUuid(applicationId)) notFound();
  const { org, supabase } = await requireOrg(orgSlug, POSTING_ROLES[kind]);
  const [{ t, locale }, { data: application, error }] = await Promise.all([
    getServerTranslations(),
    supabase
      .from("applications")
      .select("*, postings!inner(id, title, status), application_disclosures(*), application_events(*), application_notes(*)")
      .eq("id", applicationId).eq("posting_id", postingId).eq("org_id", org.id).eq("kind", kind)
      .order("id", { referencedTable: "application_events" })
      .order("created_at", { referencedTable: "application_notes", ascending: false })
      .maybeSingle(),
  ]);
  if (error) throw new Error(`Loading application failed: ${error.message}`);
  if (!application) notFound();

  const disclosure = application.application_disclosures;
  const [readable, authors] = await Promise.all([
    loadReadableDocuments(supabase, disclosure?.documents),
    getMemberCards(supabase, application.application_notes.map((note) => note.author_id)),
    supabase.rpc("mark_application_viewed", { p_id: application.id }),
  ]);
  const isRemoved = application.postings.status === "removed";
  const canAct = !isRemoved && application.status !== "withdrawn";
  const name = (disclosure?.fields as DisclosedFields | undefined)?.full_name ?? t("jobsModule.board.unavailableName");

  return (
    <>
      <PageHeader title={String(name)} description={application.postings.title} back={{ href: managePath(org.slug, kind, postingId), label: t("jobsModule.board.back") }} />
      <div className="-mt-3 flex flex-wrap items-center gap-3 text-sm text-ink-500">
        <StatusPill status={application.status} label={t(`workspace.status.${application.status}`)} />
        <span>{t("jobsModule.board.appliedOn", { date: formatDate(application.created_at, locale) })}</span>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {application.is_junior && canAct && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">{t("jobsModule.board.juniorNotice")}</p>}
          {disclosure ? (
            <Panel title={t("jobsModule.board.disclosed")} description={t("jobsModule.board.disclosedHint", { date: formatDate(disclosure.consented_at, locale) })}>
              <Disclosure applicationId={application.id} disclosure={disclosure} readableDocuments={readable} />
            </Panel>
          ) : (
            <Panel><p className="text-sm text-ink-700">{t(`jobsModule.board.${isRemoved ? "removedNotice" : "withdrawnNotice"}`)}</p></Panel>
          )}
          <Panel title={t("jobsModule.board.notes")} description={t("jobsModule.board.notesHint")}>
            <NoteForm id={application.id} />
            {application.application_notes.length > 0 && (
              <ul className="mt-5 divide-y divide-border-default border-t border-border-default">
                {application.application_notes.map((note) => (
                  <li key={note.id} className="py-4 text-sm last:pb-0">
                    <p className="leading-relaxed break-words whitespace-pre-line text-ink-800">{note.body}</p>
                    <p className="mt-1 text-ink-500">{[note.author_id && authors.get(note.author_id)?.displayName, formatDateTime(note.created_at, locale)].filter(Boolean).join(", ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <aside className="flex flex-col gap-6 max-lg:order-first">
          {canAct && nextDecisions(application.status).length > 0 && (
            <Panel title={t("jobsModule.board.decide")}>
              {application.status === "interview" && application.interview_at && (
                <p className="-mt-2 mb-4 text-sm leading-relaxed break-words text-ink-700">{[formatDateTime(application.interview_at, locale), application.interview_location].filter(Boolean).join(", ")}</p>
              )}
              <DecisionPanel id={application.id} status={application.status} interviewAt={application.interview_at} interviewLocation={application.interview_location} />
              <div className="mt-2.5 border-t border-border-default pt-2.5"><ContactButton id={application.id} kind={kind} postingId={postingId} /></div>
            </Panel>
          )}
          <Panel title={t("jobsModule.board.history")}><Timeline events={application.application_events} /></Panel>
        </aside>
      </div>
    </>
  );
}
