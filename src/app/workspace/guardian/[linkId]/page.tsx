import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { StatusPill } from "@/components/workspace/StatusPill";
import { DobCorrectionDialog, EvidenceForm, GrantConsentForm, RowAction, type Notice } from "@/features/guardian/components/GuardianForms";
import { activeConsents, PURPOSES } from "@/features/guardian/purposes";
import { getChildren, getPendingCorrection, type GuardianChild } from "@/features/guardian/queries";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Child's permissions | SportFo" };

export default async function GuardianChildPage({ params }: PageProps<"/workspace/guardian/[linkId]">) {
  const { linkId } = await params;
  const { supabase } = await requireUser(`/workspace/guardian/${linkId}`);
  const [{ t, locale }, children] = await Promise.all([getServerTranslations(), getChildren(supabase)]);
  if (!children) throw new Error("Could not load linked children");
  const child = children.find((item) => item.link_id === linkId);
  if (!child) notFound();
  const isManaged = child.status === "verified" && child.is_minor;
  const facts = [
    t(`guardianModule.relationships.${child.relationship}`),
    child.date_of_birth && t("guardianModule.child.born", { date: formatDate(child.date_of_birth, locale) }),
    child.sportfo_id && t("guardianModule.child.sportfoId", { id: child.sportfo_id }),
  ].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader title={child.name} description={child.status === "verified" ? facts : t("guardianModule.child.nameHidden")}
        back={{ href: "/workspace/guardian", label: t("guardianModule.child.back") }} actions={<StatusPill status={child.status} label={t(`workspace.status.${child.status}`)} />} />
      {child.status !== "verified" && <EvidencePanel child={child} />}
      {child.status === "verified" && !child.is_minor && <Panel><p className="text-sm text-ink-600">{t("guardianModule.child.grownUp", { name: child.name })}</p></Panel>}
      {isManaged && <ManagedChild child={child} />}
      <section className="flex flex-wrap items-center justify-between gap-4 border-t border-border-default pt-6">
        <p className="max-w-xl text-sm leading-relaxed text-ink-500">{t("guardianModule.child.endDescription")}</p>
        <div className="flex flex-wrap gap-2.5">
          {isManaged && <ReportButton entityType="member" entityId={child.child_id} />}
          <RowAction action="endLink" variant="danger" fields={{ linkId }} confirm={t("guardianModule.child.endConfirm")}>{t("guardianModule.child.end")}</RowAction>
        </div>
      </section>
    </>
  );
}

async function EvidencePanel({ child }: { child: GuardianChild }) {
  const { t } = await getServerTranslations();
  if (child.review_status === "submitted" || child.review_status === "under_review") {
    return <Panel title={t("guardianModule.child.evidence.waitingTitle")}><p className="text-sm text-ink-600">{t("guardianModule.child.evidence.waiting")}</p></Panel>;
  }
  const problem = child.review_status === "clarification" ? "clarification" : child.status === "rejected" ? "rejected" : null;
  return (
    <Panel title={t("guardianModule.child.evidence.title")} description={t("guardianModule.child.evidence.description")}>
      {problem && (
        <div className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">{t(`guardianModule.child.evidence.${problem}`)}</p>
          <p className="mt-1">{child.review_reason ?? t("guardianModule.child.evidence.noReason")}</p>
        </div>
      )}
      <EvidenceForm linkId={child.link_id} />
      <p className="mt-5 max-w-xl text-sm leading-relaxed text-ink-500">{t("guardianModule.notProof")}</p>
    </Panel>
  );
}

async function ManagedChild({ child }: { child: GuardianChild }) {
  const { user, supabase } = await requireUser(`/workspace/guardian/${child.link_id}`);
  const { t, locale } = await getServerTranslations();
  const [setting, consents, ownLinks, upcoming, pendingDob] = await Promise.all([
    supabase.from("app_settings").select("value").eq("key", "consent_notice_version").maybeSingle(),
    supabase.from("guardian_consents").select("id, purpose, status, guardian_link_id, notice_version, language, granted_at, withdrawn_at").eq("child_user_id", child.child_id).order("granted_at", { ascending: false }).limit(100),
    supabase.from("guardian_links").select("id").eq("guardian_user_id", user.id),
    supabase.from("calendar_entries").select("id, title, starts_at").eq("user_id", child.child_id).gte("starts_at", new Date().toISOString()).order("starts_at").limit(5),
    getPendingCorrection(supabase, child.child_id),
  ]);
  const version = String(setting.data?.value ?? "");
  const notices = await supabase.from("consent_notices").select("purpose, title, body, language").eq("version", version).in("language", [locale, "en"]);
  if (consents.error || notices.error || setting.error) throw new Error(`Consent read failed: ${(consents.error ?? notices.error ?? setting.error)?.message}`);
  if (upcoming.error) console.error("child calendar read failed:", upcoming.error);

  const noticeFor = (purpose: string) => notices.data.find((row) => row.purpose === purpose && row.language === locale) ?? notices.data.find((row) => row.purpose === purpose);
  // Consents through a link that has ended are already marked withdrawn, so every granted row is in force.
  const active = activeConsents(consents.data, consents.data.map((row) => row.guardian_link_id));
  const missing = PURPOSES.filter((purpose) => !active.has(purpose)).map(noticeFor).filter((notice) => notice !== undefined);
  const mine = new Set(ownLinks.data?.map((link) => link.id));

  return (
    <>
      {missing.length > 0 && (
        <Panel title={t("guardianModule.child.consent.grantTitle")} description={t("guardianModule.child.consent.grantDescription")}>
          <GrantConsentForm key={missing.map((notice) => notice.purpose).join()} linkId={child.link_id} noticeVersion={version} notices={missing as Notice[]} needsParticipation={!active.has("platform_participation")} />
        </Panel>
      )}
      <Panel title={t("guardianModule.child.consent.activeTitle")}>
        {active.size === 0 ? <p className="text-sm text-ink-600">{t("guardianModule.child.consent.activeEmpty")}</p> : (
          <ul className="divide-y divide-border-default">
            {[...active].map(([purpose, row]) => (
              <li key={purpose} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                <div className="max-w-2xl">
                  <p className="text-sm font-semibold text-ink-900">{t(`guardianModule.purposes.${purpose}`)}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">{noticeFor(purpose)?.body}</p>
                  <p className="mt-1.5 text-sm text-ink-500">{t("guardianModule.child.consent.since", { date: formatDate(row.granted_at, locale) })}</p>
                </div>
                <RowAction action="withdraw" fields={{ childId: child.child_id, purpose }} confirm={t(purpose === "platform_participation" ? "guardianModule.child.consent.withdrawAllConfirm" : "guardianModule.child.consent.withdrawConfirm")}>
                  {t("guardianModule.child.consent.withdraw")}<span className="sr-only">: {t(`guardianModule.purposes.${purpose}`)}</span>
                </RowAction>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={t("guardianModule.child.activity.title")} description={t("guardianModule.child.activity.description")}
        action={child.date_of_birth && !pendingDob ? <DobCorrectionDialog userId={child.child_id} currentDob={child.date_of_birth} today={todayInIndia()} /> : undefined}>
        {pendingDob && <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-800">{t("guardianModule.dob.pending", { date: formatDate(pendingDob, locale) })}</p>}
        <dl className="divide-y divide-border-default text-sm">
          {(["applications", "events", "contacts"] as const).map((key) => (
            <div key={key} className="flex justify-between gap-4 py-2.5 first:pt-0">
              <dt className="text-ink-600">{t(`guardianModule.child.activity.${key}`)}</dt>
              <dd className="font-semibold text-ink-900 tabular-nums">{child.activity?.[key] ?? 0}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-ink-600">{t("guardianModule.child.activity.profile")}</dt>
            <dd className="font-semibold text-ink-900">
              {child.public_slug ? <Link href={`/a/${child.public_slug}`} className="text-brand-700 hover:underline">{t("guardianModule.child.activity.view")}</Link> : t("guardianModule.child.activity.private")}
            </dd>
          </div>
        </dl>
        <h3 className="mt-5 text-sm font-semibold text-ink-900">{t("guardianModule.child.activity.next")}</h3>
        {upcoming.data?.length ? (
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {upcoming.data.map((entry) => <li key={entry.id} className="text-ink-800">{entry.title}<span className="text-ink-500">, {formatDateTime(entry.starts_at, locale)}</span></li>)}
          </ul>
        ) : <p className="mt-1.5 text-sm text-ink-500">{t("guardianModule.child.activity.nothingNext")}</p>}
      </Panel>
      <Panel title={t("guardianModule.child.history.title")}>
        {consents.data.length === 0 ? <p className="text-sm text-ink-600">{t("guardianModule.child.history.empty")}</p> : (
          <ul className="divide-y divide-border-default text-sm">
            {consents.data.map((row) => (
              <li key={row.id} className="py-3 first:pt-0 last:pb-0">
                <p className="font-medium text-ink-900">{t(`guardianModule.purposes.${row.purpose}`)}</p>
                <p className="mt-0.5 text-ink-500">
                  {t("guardianModule.child.history.granted", { date: formatDateTime(row.granted_at, locale) })} {t(mine.has(row.guardian_link_id) ? "guardianModule.child.history.byYou" : "guardianModule.child.history.byOther")}
                  {row.withdrawn_at && `. ${t("guardianModule.child.history.withdrawn", { date: formatDateTime(row.withdrawn_at, locale) })}`}
                  {`. ${t("guardianModule.child.history.version", { version: row.notice_version, language: row.language })}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
