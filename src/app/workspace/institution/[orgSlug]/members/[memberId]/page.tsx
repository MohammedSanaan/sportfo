import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass } from "@/components/workspace/button-class";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { ClaimLinkForm, MemberForm, RowAction } from "@/features/institution/components/InstitutionForms";
import { requireInstitution } from "@/features/institution/context";
import { getCohorts, getMember, STATUS_TONES } from "@/features/institution/queries";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Roster record | SportFo" };

export default async function MemberPage({ params, searchParams }: PageProps<"/workspace/institution/[orgSlug]/members/[memberId]">) {
  const [{ orgSlug, memberId }, { edit }] = await Promise.all([params, searchParams]);
  const [{ supabase, org, isManager, base }, { t, locale }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  const [member, cohorts] = await Promise.all([getMember(supabase, org.id, memberId), getCohorts(supabase, org.id)]);
  if (!member) notFound();
  const isUntouched = !member.member_claimed_at && !member.guardian_claimed_at && member.status !== "left";
  const canClaim = member.status !== "left" && (!member.member_claimed_at || (member.is_minor && !member.guardian_claimed_at));
  const href = `${base}/members/${member.id}`;

  if (edit && isUntouched) {
    const options = cohorts.filter((item) => !item.archived || item.cohort_id === member.cohort_id).map((item) => ({ value: item.cohort_id, label: item.name }));
    return (
      <>
        <PageHeader title={t("institutionModule.form.editTitle")} back={{ href, label: member.full_name }} />
        <MemberForm orgSlug={org.slug} cohorts={options} member={member} />
      </>
    );
  }

  const creator = member.created_by ? (await getMemberCards(supabase, [member.created_by])).get(member.created_by)?.displayName : undefined;
  const facts: Array<[string, string | null | undefined | false]> = [
    ["form.cohort", cohorts.find((item) => item.cohort_id === member.cohort_id)?.name],
    ["form.date_of_birth", formatDate(member.date_of_birth, locale)],
    ["form.roll_number", member.roll_number],
    ["form.gender", member.gender && t(`institutionModule.form.genders.${member.gender}`)],
    ["form.sport", member.sport],
    ["form.city", [member.city, member.state].filter(Boolean).join(", ")],
    ["form.phone", member.phone],
    ["form.email", member.email],
    ["form.guardian", [member.guardian_name, member.guardian_relationship && t(`guardianModule.relationships.${member.guardian_relationship}`), member.guardian_phone].filter(Boolean).join(", ")],
    ["member.sportfoId", member.sportfo_id],
    ["member.assistedReason", member.assisted_reason],
    ["form.agreement", member.agreement_method && t(`institutionModule.form.agreements.${member.agreement_method}`)],
    ["member.consents", member.consents && (member.consents.map((purpose) => t(`guardianModule.purposes.${purpose}`)).join(", ") || t("institutionModule.member.noConsents"))],
  ];

  return (
    <>
      <PageHeader title={member.full_name} description={t(`institutionModule.statusHelp.${member.status}`)} back={{ href: base, label: t("institutionModule.tabs.members") }}
        actions={<StatusPill status={member.status} tone={STATUS_TONES[member.status]} label={t(`institutionModule.status.${member.status}`)} />} />
      {canClaim && (
        <Panel title={t("institutionModule.member.claimTitle")} description={t("institutionModule.member.claimDescription")}>
          {member.claim_expires_at && <p className="mb-4 text-sm text-ink-700">{t("institutionModule.member.claimActive", { date: formatDateTime(member.claim_expires_at, locale) })}</p>}
          <ClaimLinkForm memberId={member.id} />
        </Panel>
      )}
      <Panel title={t("institutionModule.member.details")} action={isUntouched ? <Link href={`${href}?edit=1`} className={buttonClass("secondary")}>{t("institutionModule.member.edit")}</Link> : undefined}>
        <dl className="divide-y divide-border-default text-sm">
          {facts.filter(([, value]) => value).map(([key, value]) => (
            <div key={key} className="grid gap-1 py-3 first:pt-0 sm:grid-cols-[14rem_1fr]">
              <dt className="text-ink-500">{t(`institutionModule.${key}`)}</dt>
              <dd className="break-words text-ink-900">{value}</dd>
            </div>
          ))}
        </dl>
        {!member.sharing && member.status !== "left" && <p className="mt-3 rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-600">{t("institutionModule.member.hidden")}</p>}
        <p className="mt-4 text-sm text-ink-500">
          {[t("institutionModule.member.source", { name: creator ?? t("institutionModule.imports.someone"), date: formatDate(member.created_at, locale) }) + (member.source === "import" ? ` ${t("institutionModule.member.imported")}` : ""),
            member.guardian_claimed_at && t("institutionModule.member.guardianClaimed", { date: formatDate(member.guardian_claimed_at, locale) }),
            member.member_claimed_at && t("institutionModule.member.claimed", { date: formatDate(member.member_claimed_at, locale) })].filter(Boolean).join(". ")}
        </p>
      </Panel>
      {isManager && <RowAction action="removeMember" variant="danger" fields={{ id: member.id, orgSlug: org.slug }} confirm={t("institutionModule.member.removeConfirm")}>{t("institutionModule.member.remove")}</RowAction>}
    </>
  );
}
