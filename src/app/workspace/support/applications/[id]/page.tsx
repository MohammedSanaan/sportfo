import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { isUuid, shortReference } from "@/features/services/options";
import { sumRecords, supportPermissions, type SupportSide } from "@/features/support/application-state";
import { CommitDialog, Decision, RecordDialog, StartReview, SupportMessageForm } from "@/features/support/components/ApplicationActions";
import { applicationStatus } from "@/features/support/labels";
import { getServerTranslations } from "@/i18n/server";
import { organisationsWithRole, requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";

export const metadata: Metadata = { title: "Support application | SportFo" };

export default async function SupportApplicationPage({ params }: PageProps<"/workspace/support/applications/[id]">) {
  const { id } = await params;
  const { user, access, supabase } = await requireUser(`/workspace/support/applications/${id}`);
  if (!isUuid(id)) notFound();
  const { data: application, error } = await supabase.from("support_applications").select("*, support_programmes(id, slug, title, budget_inr, per_person_cap_inr), organisations(name)").eq("id", id).maybeSingle();
  if (error) throw new Error(`Loading application failed: ${error.message}`);
  if (!application) notFound();

  const [{ t, locale }, records, link, cards, documents, grants, siblings] = await Promise.all([
    getServerTranslations(),
    supabase.from("support_records").select("*, support_record_documents(document_id, title)").eq("application_id", id).order("created_at"),
    supabase.from("guardian_links").select("id").eq("guardian_user_id", user.id).eq("child_user_id", application.applicant_id).eq("status", "verified").maybeSingle(),
    getMemberCards(supabase, [application.applicant_id]),
    supabase.from("member_documents").select("id, title").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("contact_grants").select("user_low, user_high").eq("context_type", "support").eq("context_id", id).is("revoked_at", null).limit(1),
    supabase.from("support_applications").select("committed_inr").eq("programme_id", application.programme_id).gt("committed_inr", 0),
  ]);
  if (records.error) throw new Error(`Loading support records failed: ${records.error.message}`);
  const managedOrg = organisationsWithRole(access, ["owner", "admin"]).find((org) => org.id === application.org_id);
  const side: SupportSide = user.id === application.applicant_id ? "applicant" : link.data ? "guardian" : managedOrg ? "sponsor" : "staff";
  const totals = sumRecords(application.committed_inr, records.data);
  const can = supportPermissions(application.status, side, totals);
  const programme = application.support_programmes;
  const applicant = cards.get(application.applicant_id);
  const status = applicationStatus(t, application.status);
  const files = documents.data ?? [];
  const today = todayInIndia();
  const grant = grants.data?.[0];
  const contactId = grant ? (grant.user_low === user.id ? grant.user_high : grant.user_low) : null;
  // Meaningful for the sponsor only: applicants can read just their own row.
  const available = programme ? Math.min(programme.per_person_cap_inr, programme.budget_inr - (siblings.data ?? []).reduce((sum, row) => sum + row.committed_inr, 0)) : 0;
  const hasMoney = totals.committed > 0;
  const back = side === "sponsor" && managedOrg
    ? { href: `/workspace/organisations/${managedOrg.slug}/support/${application.programme_id}`, label: programme?.title ?? t("supportModule.page.programmes") }
    : { href: "/workspace/support?tab=applications", label: t("supportModule.page.applications") };
  const sideKey = side === "sponsor" ? "sponsor" : "applicant";

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={application.need_title} back={back} actions={<StatusPill {...status} />} />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <p className="text-[15px] leading-relaxed text-ink-700">{t(`supportModule.next.${application.status}.${sideKey}`)}</p>
          {hasMoney && (
            <Panel title={t("supportModule.tracker.title")} description={t("supportModule.tracker.help")}>
              <dl className="flex flex-col gap-4">
                {(["committed", "received", "allocated", "utilised"] as const).map((stage) => (
                  <div key={stage}>
                    <div className="flex items-baseline justify-between gap-4 text-sm">
                      <dt className="text-ink-600">{t(`supportModule.tracker.${stage}`)}</dt>
                      <dd className="font-semibold text-ink-900 tabular-nums">{formatInr(totals[stage])}</dd>
                    </div>
                    <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.round((totals[stage] / totals.committed) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </dl>
              {can.record.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2.5 border-t border-border-default pt-5">
                  {can.record.map(({ stage, left }, index) => <RecordDialog key={stage} id={id} stage={stage} left={left} today={today} documents={files} variant={index === can.record.length - 1 ? "primary" : "secondary"} />)}
                </div>
              )}
              {side === "sponsor" && totals.received < totals.committed && <p className="mt-5 rounded-xl bg-surface-muted px-4 py-3 text-sm leading-relaxed text-ink-600">{t("supportModule.tracker.sponsorPay")}</p>}
            </Panel>
          )}
          <Panel title={t("supportModule.application.need")}>
            <dl className="flex flex-col gap-3 text-sm">
              <div><dt className="text-ink-500">{t("supportModule.apply.category")}</dt><dd className="mt-0.5 font-medium text-ink-900">{t(`supportModule.needs.${application.need_category}`)}</dd></div>
              <div><dt className="text-ink-500">{t("supportModule.application.asked")}</dt><dd className="mt-0.5 font-medium text-ink-900 tabular-nums">{formatInr(application.amount_requested_inr)}</dd></div>
              {application.need_details && <div><dt className="text-ink-500">{t("supportModule.apply.details")}</dt><dd className="mt-0.5 leading-relaxed break-words whitespace-pre-line text-ink-800">{application.need_details}</dd></div>}
            </dl>
          </Panel>
          <Panel title={t("servicesModule.timeline.title")}>
            <ol className="divide-y divide-border-default">
              {records.data.map((record) => (
                <li key={record.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <p className="font-medium text-ink-900">{t(`supportModule.trail.${record.stage}`, { who: record.side === side ? t("servicesModule.sides.you") : t(`supportModule.sides.${record.side}`) })}</p>
                    {record.amount_inr !== null && <p className="shrink-0 font-semibold text-ink-900 tabular-nums">{formatInr(record.amount_inr)}</p>}
                  </div>
                  <time dateTime={record.occurred_on} className="mt-0.5 block text-xs text-ink-500">{formatDate(record.occurred_on, locale)}</time>
                  {record.note && <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{record.note}</p>}
                  {record.support_record_documents.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {record.support_record_documents.map((document) => (
                        <li key={document.document_id}>
                          <a href={`/workspace/vault/${document.document_id}/open`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-default px-3.5 text-sm font-medium text-brand-700 hover:bg-surface-muted">
                            <FileText aria-hidden className="h-4 w-4 shrink-0" />{document.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
            {can.message && <div className="mt-6 border-t border-border-default pt-5"><SupportMessageForm id={id} /></div>}
          </Panel>
        </div>

        <aside className="flex flex-col gap-4 rounded-2xl border border-border-default bg-surface p-5 lg:sticky lg:top-6">
          <dl className="flex flex-col gap-4 text-sm">
            {side !== "applicant" && <Detail label={t("supportModule.sides.applicant")} value={applicant?.displayName ?? ""} note={side === "sponsor" && applicant?.isJunior ? t("supportModule.application.juniorNote") : undefined} />}
            {side !== "sponsor" && <Detail label={t("supportModule.sides.sponsor")} value={application.organisations?.name ?? ""} />}
            {programme && <Detail label={t("supportModule.application.programme")} value={programme.title} href={`/workspace/support/programmes/${programme.slug}`} />}
            {side === "sponsor" && (
              <>
                <Detail label={t("supportModule.application.sport")} value={application.shared_sport ?? t("supportModule.application.notStated")} />
                <Detail label={t("supportModule.application.state")} value={application.shared_state ?? t("supportModule.application.notStated")} />
                <Detail label={t("supportModule.application.age")} value={application.shared_age_group ? t(`servicesModule.ageGroups.${application.shared_age_group}`) : t("supportModule.application.notStated")} />
              </>
            )}
            <Detail label={t("servicesModule.request.reference")} value={shortReference("SP", id)} />
          </dl>
          <div className="flex flex-col gap-2.5 border-t border-border-default pt-5 empty:hidden [&_button]:w-full">
            {can.decide && available > 0 && <CommitDialog id={id} suggested={Math.min(application.amount_requested_inr, available)} available={available} />}
            {can.decide && available <= 0 && <p className="text-sm text-ink-600">{t("supportModule.commit.none")}</p>}
            {can.review && <StartReview id={id} />}
            {can.decide && application.status !== "clarification" && <Decision id={id} step="clarification" />}
            {can.decide && <Decision id={id} step="declined" />}
            {can.addUpdate && <RecordDialog id={id} stage="note" today={today} documents={files} />}
            {contactId && <Link href={`/workspace/messages/new?to=${contactId}&type=support&id=${id}`} className={buttonClass("secondary")}><MessageSquare aria-hidden className="h-4 w-4" />{t(side === "sponsor" ? (applicant?.isJunior ? "servicesModule.request.messageGuardian" : "supportModule.application.messageApplicant") : "supportModule.application.messageSponsor")}</Link>}
            {can.release && <Decision id={id} step="release" />}
            {can.withdraw && <Decision id={id} step="withdrawn" />}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Detail({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  return (
    <div>
      <dt className="text-ink-500">{label}</dt>
      <dd className="mt-0.5 font-medium break-words text-ink-900">{href ? <Link href={href} className="text-brand-700 hover:underline">{value}</Link> : value}</dd>
      {note && <dd className="mt-1 text-xs leading-relaxed text-ink-500">{note}</dd>}
    </div>
  );
}
