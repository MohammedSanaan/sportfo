import type { Metadata } from "next";
import Link from "next/link";
import { Check, ChevronRight, Minus, UsersRound } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { DobCorrectionDialog, RedeemForm, RowAction } from "@/features/guardian/components/GuardianForms";
import { InstitutionRecords } from "@/features/guardian/components/InstitutionRecords";
import { InviteDialog } from "@/features/guardian/components/InviteDialog";
import { activeConsents, PURPOSES } from "@/features/guardian/purposes";
import { getChildren, getInstitutionRecords, getPendingCorrection } from "@/features/guardian/queries";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Family and consent | SportFo" };

export default async function GuardianPage({ searchParams }: PageProps<"/workspace/guardian">) {
  const { user, access, supabase } = await requireUser("/workspace/guardian");
  const [{ t, locale }, { code }] = await Promise.all([getServerTranslations(), searchParams]);
  const [records, { data: invites, error: invitesError }] = await Promise.all([
    getInstitutionRecords(supabase),
    supabase.from("guardian_invites").select("id, direction, relationship, expires_at").is("used_at", null).is("cancelled_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }),
  ]);
  if (invitesError) console.error("guardian_invites read failed:", invitesError);
  const isMinor = access.is_minor;

  return (
    <>
      <PageHeader title={t("guardianModule.title")} description={t(isMinor ? "guardianModule.descriptionChild" : "guardianModule.descriptionAdult")} actions={<InviteDialog isMinor={isMinor} variant="primary" />} />
      {isMinor ? <ChildView userId={user.id} /> : <GuardianView />}
      <Panel title={t("guardianModule.redeem.title")} description={t(isMinor ? "guardianModule.redeem.descriptionChild" : "guardianModule.redeem.descriptionAdult")}>
        <RedeemForm isMinor={isMinor} defaultCode={typeof code === "string" ? code : undefined} />
        <p className="mt-5 max-w-2xl text-sm leading-relaxed text-ink-500">{t("guardianModule.notProof")}</p>
      </Panel>
      {invites && invites.length > 0 && (
        <Panel title={t("guardianModule.invites.title")}>
          <ul className="divide-y divide-border-default">
            {invites.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <p className="text-sm text-ink-800">
                  {invite.direction === "invite_child" ? t("guardianModule.invites.child", { relationship: t(`guardianModule.relationships.${invite.relationship}`) }) : t("guardianModule.invites.guardian")}
                  <span className="mt-0.5 block text-ink-500">{t("guardianModule.invites.expires", { date: formatDateTime(invite.expires_at, locale) })}</span>
                </p>
                <RowAction action="cancelInvite" fields={{ id: invite.id }}>{t("guardianModule.invites.cancel")}</RowAction>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <InstitutionRecords records={records} />
    </>
  );
}

async function GuardianView() {
  const { supabase } = await requireUser("/workspace/guardian");
  const [{ t }, children] = await Promise.all([getServerTranslations(), getChildren(supabase)]);
  if (!children) return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("guardianModule.loadError")}</p>;
  if (children.length === 0) return <EmptyState icon={UsersRound} title={t("guardianModule.children.title")} description={t("guardianModule.children.empty")} />;

  const verified = children.filter((child) => child.status === "verified" && child.is_minor);
  const { data: consents, error } = await supabase.from("guardian_consents").select("child_user_id, purpose").eq("status", "granted").in("child_user_id", verified.map((child) => child.child_id));
  if (error) console.error("guardian_consents read failed:", error);
  const summary = (child: (typeof children)[number]) => {
    if (child.status === "verified" && !child.is_minor) return t("guardianModule.children.grownUp");
    if (child.status === "verified") return t("guardianModule.children.permissions", { count: new Set(consents?.filter((row) => row.child_user_id === child.child_id).map((row) => row.purpose)).size, total: PURPOSES.length });
    return t(child.review_status === "submitted" || child.review_status === "under_review" ? "guardianModule.children.checking" : "guardianModule.children.needsEvidence");
  };
  return (
    <Panel title={t("guardianModule.children.title")} description={t("guardianModule.children.description")}>
      <ul className="-mx-2 divide-y divide-border-default">
        {children.map((child) => (
          <li key={child.link_id}>
            <Link href={`/workspace/guardian/${child.link_id}`} className="flex min-h-16 items-center gap-4 rounded-xl px-2 py-3 hover:bg-surface-muted">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink-900">{child.name}</p>
                <p className="mt-0.5 text-sm text-ink-500">{summary(child)}</p>
              </div>
              <StatusPill status={child.status} label={t(`workspace.status.${child.status}`)} />
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-ink-400" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

async function ChildView({ userId }: { userId: string }) {
  const { supabase } = await requireUser("/workspace/guardian");
  const [{ t, locale }, links, consents, profile, pendingDob] = await Promise.all([
    getServerTranslations(),
    supabase.from("guardian_links").select("id, guardian_user_id, relationship, status, verified_at").eq("child_user_id", userId).in("status", ["pending", "verified"]).order("created_at"),
    supabase.from("guardian_consents").select("purpose, status, guardian_link_id, notice_version, granted_at").eq("child_user_id", userId).eq("status", "granted"),
    supabase.from("athlete_profiles").select("date_of_birth").eq("user_id", userId).maybeSingle(),
    getPendingCorrection(supabase, userId),
  ]);
  if (links.error || consents.error) {
    console.error("child guardian view failed:", links.error ?? consents.error);
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("guardianModule.loadError")}</p>;
  }
  const cards = await getMemberCards(supabase, links.data.map((link) => link.guardian_user_id));
  const active = activeConsents(consents.data, links.data.filter((link) => link.status === "verified").map((link) => link.id));
  const dob = profile.data?.date_of_birth;
  return (
    <>
      <Panel title={t("guardianModule.guardians.title")} description={links.data.length > 0 ? t("guardianModule.guardians.description") : undefined}>
        {links.data.length === 0 ? (
          <p className="max-w-2xl text-sm leading-relaxed text-ink-600">{t("guardianModule.guardians.empty")}</p>
        ) : (
          <ul className="divide-y divide-border-default">
            {links.data.map((link) => (
              <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-semibold text-ink-900">{cards.get(link.guardian_user_id)?.displayName ?? t("guardianModule.relationships.other")}</p>
                  <p className="mt-0.5 text-sm text-ink-500">
                    {t(`guardianModule.relationships.${link.relationship}`)}
                    {link.status === "pending" && `. ${t("guardianModule.guardians.pending")}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill status={link.status} label={t(`workspace.status.${link.status}`)} />
                  <RowAction action="endLink" fields={{ linkId: link.id }} confirm={t("guardianModule.guardians.endConfirm")}>{t("guardianModule.guardians.end")}</RowAction>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={t("guardianModule.allowed.title")} description={t("guardianModule.allowed.description")}
        action={dob && !pendingDob ? <DobCorrectionDialog userId={userId} currentDob={dob} today={todayInIndia()} /> : undefined}>
        {pendingDob && <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-800">{t("guardianModule.dob.pending", { date: formatDate(pendingDob, locale) })}</p>}
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {PURPOSES.map((purpose) => {
            const isAllowed = active.has(purpose);
            const Icon = isAllowed ? Check : Minus;
            return (
              <li key={purpose} className="flex items-center gap-3 border-b border-border-default py-3 text-sm">
                <Icon aria-hidden className={isAllowed ? "h-4 w-4 text-emerald-700" : "h-4 w-4 text-ink-400"} />
                <span className="flex-1 text-ink-800">{t(`guardianModule.purposes.${purpose}`)}</span>
                <span className={isAllowed ? "font-medium text-emerald-800" : "text-ink-500"}>{t(isAllowed ? "guardianModule.allowed.yes" : "guardianModule.allowed.no")}</span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );
}
