import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { VerificationForm } from "@/features/organisations/components/SettingsForms";
import { requireOrg } from "@/features/organisations/get-org";
import { MANAGER_ROLES } from "@/features/organisations/roles";
import { canSubmitVerification, effectiveVerification } from "@/features/organisations/verification";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Organisation verification | SportFo" };

export default async function OrganisationVerificationPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/settings/verification">) {
  const { orgSlug } = await params;
  const { org, user, supabase } = await requireOrg(orgSlug, MANAGER_ROLES);
  const { t: translate, locale } = await getServerTranslations();
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const today = todayInIndia();
  const status = effectiveVerification(org, today);

  const [requests, documents] = await Promise.all([
    supabase.from("verification_requests")
      .select("id, status, decision_reason, created_at, verification_events(id, to_status, note, created_at)")
      .eq("subject_type", "organisation").eq("subject_id", org.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("member_documents").select("title, path").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
  ]);
  if (requests.error) throw new Error(`Loading verification failed: ${requests.error.message}`);
  const latest = requests.data[0];
  const openStatus = requests.data.find((request) => ["submitted", "under_review", "clarification"].includes(request.status))?.status;
  const answering = openStatus === "clarification";
  const canSubmit = org.status === "active" && (answering || (!openStatus && canSubmitVerification(org, today)));
  const events = requests.data
    .flatMap((request) => request.verification_events)
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={t("verification.title")} back={{ href: `/workspace/organisations/${org.slug}/settings`, label: t("tabs.settings") }} />
      <Panel>
        <StatusPill status={status} label={translate(`workspace.status.${status}`)} />
        <p className="mt-3 text-sm leading-relaxed text-ink-600">{t(`verification.explain.${status}`, { date: formatDate(org.verified_until, locale) || t("verification.noEnd") })}</p>
        {latest?.decision_reason && ["clarification", "rejected", "revoked"].includes(status) && (
          <blockquote className="mt-4 border-l-2 border-border-strong pl-4 text-sm leading-relaxed text-ink-800">
            <span className="mb-1 block text-ink-500">{t("verification.reviewerSaid")}</span>{latest.decision_reason}
          </blockquote>
        )}
      </Panel>
      {canSubmit && (
        <Panel title={t(answering ? "verification.answerTitle" : status === "verified" ? "verification.renewTitle" : "verification.submitTitle")} description={t("verification.evidenceDescription")}>
          <VerificationForm orgId={org.id} userId={user.id} documents={documents.data ?? []} answering={answering} />
        </Panel>
      )}
      {events.length > 0 && (
        <Panel title={t("verification.history")}>
          <ol className="divide-y divide-border-default">
            {events.map((event) => (
              <li key={event.id} className="flex flex-col gap-1 py-3 text-sm first:pt-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-6">
                <div className="min-w-0"><p className="font-medium text-ink-900">{translate(`workspace.status.${event.to_status}`)}</p>{event.note && <p className="mt-0.5 break-words text-ink-600">{event.note}</p>}</div>
                <time dateTime={event.created_at} className="shrink-0 text-ink-500">{formatDateTime(event.created_at, locale)}</time>
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </div>
  );
}
