import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { isUuid } from "@/features/admin-console/query";
import { claimLabelKey, effectiveStatus, OPEN_STATUSES } from "@/features/verification/claims";
import { EvidenceList } from "@/features/verification/components/EvidenceList";
import { ReplyForm, WithdrawForm } from "@/features/verification/components/RequestActions";
import { Timeline } from "@/features/verification/components/Timeline";
import { getEvidenceFiles } from "@/features/verification/evidence";
import { getVaultDocuments } from "@/features/verification/vault-documents";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Verification request | SportFo" };

export default async function VerificationRequestPage({ params }: PageProps<"/workspace/verification/[id]">) {
  const { id } = await params;
  const [{ user, supabase }, { t, locale }] = await Promise.all([requireUser(`/workspace/verification/${id}`), getServerTranslations()]);
  if (!isUuid(id)) notFound();
  // Reviewers can read other people's requests; this page is only for your own.
  const { data: request, error } = await supabase
    .from("verification_requests").select("*, verification_events(id, from_status, to_status, note, created_at)")
    .eq("id", id).eq("requester_id", user.id).order("id", { referencedTable: "verification_events" }).maybeSingle();
  if (error) throw error;
  if (!request) notFound();
  const status = effectiveStatus(request.status, request.expires_at, todayInIndia());
  const needsReply = status === "clarification";
  const [files, documents] = await Promise.all([
    getEvidenceFiles(supabase, request.evidence_paths),
    needsReply ? getVaultDocuments(supabase, user.id, locale) : [],
  ]);
  const hint = status === "expired" ? "expiredHint" : status === "rejected" ? "rejectedHint" : null;

  return (
    <>
      <PageHeader
        title={request.title}
        back={{ href: "/workspace/verification", label: t("verificationModule.detail.back") }}
        actions={OPEN_STATUSES.includes(status) ? <WithdrawForm requestId={request.id} /> : undefined}
      />
      <div className="-mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-500">
        <StatusPill status={status} label={t(`workspace.status.${status}`)} />
        <span>{t(claimLabelKey(request.subject_type, request.subject_id))}</span>
        <span>{t("verificationModule.submittedOn", { date: formatDate(request.created_at, locale) })}</span>
        {status === "verified" && <span>{request.expires_at ? t("verificationModule.validUntilRenew", { date: formatDate(request.expires_at, locale) }) : t("verificationModule.noExpiry")}</span>}
      </div>
      {needsReply && (
        <Panel title={t("verificationModule.detail.replyTitle")} className="border-amber-200">
          <p className="mb-6 max-w-prose rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed whitespace-pre-line text-amber-900">{request.decision_reason}</p>
          <ReplyForm requestId={request.id} documents={documents.filter((document) => !request.evidence_paths.includes(document.path))} />
        </Panel>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-5">
          <Panel title={t("verificationModule.detail.evidence")}><EvidenceList files={files} /></Panel>
          {request.statement && (
            <Panel title={t("verificationModule.detail.yourDetails")}>
              <p className="max-w-prose text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{request.statement}</p>
            </Panel>
          )}
        </div>
        <Panel title={t("verificationModule.detail.timeline")}>
          <Timeline events={request.verification_events} />
          {hint && <p className="mt-6 border-t border-border-default pt-4 text-sm leading-relaxed text-ink-600">{t(`verificationModule.detail.${hint}`)}</p>}
        </Panel>
      </div>
    </>
  );
}
