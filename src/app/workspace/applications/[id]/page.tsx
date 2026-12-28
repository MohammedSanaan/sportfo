import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass } from "@/components/workspace/button-class";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { PaymentPanel } from "@/components/workspace/PaymentPanel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { Disclosure } from "@/features/applications/components/Disclosure";
import { Timeline } from "@/features/applications/components/Timeline";
import { WithdrawDialog } from "@/features/applications/components/WithdrawDialog";
import { loadReadableDocuments } from "@/features/applications/documents";
import { canWithdraw } from "@/features/applications/status";
import { postingHref } from "@/features/opportunities/posting";
import { isUuid } from "@/features/opportunities/roles";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Application | SportFo" };

export default async function ApplicationPage({ params }: PageProps<"/workspace/applications/[id]">) {
  const { id } = await params;
  const { user, supabase } = await requireUser(`/workspace/applications/${id}`);
  if (!isUuid(id)) notFound();
  const { data: application, error } = await supabase
    .from("applications")
    .select("*, postings(id, kind, slug, title, fee_amount, status), organisations(name), application_disclosures(*), application_events(*)")
    .eq("id", id)
    .order("id", { referencedTable: "application_events" })
    .maybeSingle();
  if (error) throw new Error(`Loading application failed: ${error.message}`);
  if (!application) notFound();

  const isOwn = application.applicant_id === user.id;
  if (!isOwn) {
    // The posting team can read this row too, but has its own page for it.
    const { data: link } = await supabase.from("guardian_links").select("id").eq("guardian_user_id", user.id).eq("child_user_id", application.applicant_id).eq("status", "verified").maybeSingle();
    if (!link) notFound();
  }
  const posting = application.postings;
  const disclosure = application.application_disclosures;
  const [{ t, locale }, readable, { data: contacts }, cards] = await Promise.all([
    getServerTranslations(),
    loadReadableDocuments(supabase, disclosure?.documents),
    isOwn
      ? supabase.from("contact_grants").select("user_low, user_high").eq("context_type", application.kind).eq("context_id", application.posting_id).is("revoked_at", null).order("created_at", { ascending: false }).limit(1)
      : { data: null },
    isOwn ? null : getMemberCards(supabase, [application.applicant_id]),
  ]);
  const s = (key: string, vars?: Record<string, string | number>) => t(`jobsModule.applications.${key}`, vars);
  const org = application.organisations?.name ?? "";
  const title = posting?.title ?? "";
  const contact = contacts?.[0] && (contacts[0].user_low === user.id ? contacts[0].user_high : contacts[0].user_low);
  const isWithdrawn = application.status === "withdrawn";
  const isActive = canWithdraw(application.status);

  return (
    <>
      <PageHeader
        title={title}
        description={[cards?.get(application.applicant_id)?.displayName, org].filter(Boolean).join(" · ")}
        back={{ href: `/workspace/applications${isOwn ? "" : "?tab=family"}`, label: s("back") }}
      />
      <div className="-mt-3 flex flex-wrap items-center gap-3 text-sm text-ink-500">
        <StatusPill status={application.status} label={t(`workspace.status.${application.status}`)} />
        <span>{s("applied", { date: formatDate(application.created_at, locale) })}</span>
        {isActive && <span>{application.viewed_at ? s("seen", { org, date: formatDate(application.viewed_at, locale) }) : s("notSeen", { org })}</span>}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {application.status === "interview" && application.interview_at && (
            <Panel title={s("interviewTitle")}>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div><dt className="text-ink-500">{s("interviewWhen")}</dt><dd className="mt-0.5 font-medium text-ink-900">{formatDateTime(application.interview_at, locale)}</dd></div>
                {application.interview_location && (
                  <div className="min-w-0"><dt className="text-ink-500">{s("interviewWhere")}</dt><dd className="mt-0.5 font-medium break-words text-ink-900">{application.interview_location}</dd></div>
                )}
              </dl>
            </Panel>
          )}
          {application.status === "accepted" && (
            <Panel title={s("acceptedTitle")}>
              <p className="text-sm text-ink-700">{s("acceptedBody", { org })}</p>
            </Panel>
          )}
          {application.status === "accepted" && posting && posting.status !== "removed" && posting.fee_amount > 0 && (
            <PaymentPanel amount={posting.fee_amount} label={s("feeLabel", { title })} reference={`APP-${application.id.slice(0, 8).toUpperCase()}`} />
          )}
          <Panel title={s("timeline")}><Timeline events={application.application_events} /></Panel>
          {disclosure && (
            <Panel title={s("shared")} description={s(isWithdrawn || posting?.status === "removed" ? "sharedWithdrawn" : "sharedHint", { org })}>
              <Disclosure applicationId={application.id} disclosure={disclosure} readableDocuments={readable} />
            </Panel>
          )}
        </div>
        <aside className="flex flex-col gap-2.5">
          {isActive && contact && (
            <Link href={`/workspace/messages/new?${new URLSearchParams({ to: contact, type: application.kind, id: application.posting_id })}`} className={buttonClass("secondary", "w-full")}>{s("message", { org })}</Link>
          )}
          {posting && <Link href={postingHref(posting.kind, posting.slug)} className={buttonClass("secondary", "w-full")}>{s("viewListing")}</Link>}
          {isActive && <WithdrawDialog id={application.id} orgName={org} />}
        </aside>
      </div>
    </>
  );
}
