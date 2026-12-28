import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Panel } from "@/components/workspace/Panel";
import { LeaveOrganisation } from "@/features/organisations/components/MemberForms";
import { requireOrg } from "@/features/organisations/get-org";
import { MANAGER_ROLES, tabPath } from "@/features/organisations/roles";
import { effectiveVerification } from "@/features/organisations/verification";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Organisation overview | SportFo" };

export default async function OrganisationOverviewPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]">) {
  const { orgSlug } = await params;
  const { notice } = await searchParams;
  const { org, role, user, supabase } = await requireOrg(orgSlug);
  const { t: translate, locale } = await getServerTranslations();
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const manages = MANAGER_ROLES.includes(role);
  const status = effectiveVerification(org, todayInIndia());

  const [members, teams] = await Promise.all([
    supabase.from("organisation_members").select("user_id", { count: "exact", head: true }).eq("org_id", org.id).eq("status", "active"),
    supabase.from("organisation_teams").select("id", { count: "exact", head: true }).eq("org_id", org.id).eq("status", "active"),
  ]);
  const settings = tabPath(org.slug, "settings");
  const steps = manages ? [
    { key: "profile", href: settings, done: Boolean(org.description && org.logo_path && org.city) },
    { key: "verify", href: `${settings}/verification`, done: ["verified", "submitted", "under_review"].includes(status) },
    { key: "team", href: tabPath(org.slug, "teams"), done: (teams.count ?? 0) > 0 },
    { key: "invite", href: tabPath(org.slug, "members"), done: (members.count ?? 0) > 1 },
    { key: "public", href: settings, done: org.is_public },
  ].filter((step) => !step.done) : [];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">{t("tabs.overview")}</h1>
      {notice === "role" && <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("overview.noAccess", { role: t(`roles.${role}.label`) })}</p>}

      {manages && (
        <Panel title={t("overview.verification")} action={<Link href={`${settings}/verification`} className="flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">{t("overview.viewVerification")}</Link>}>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-600">
            {t(`verification.explain.${status}`, { date: formatDate(status === "expired" || status === "verified" ? org.verified_until : null, locale) || t("verification.noEnd") })}
          </p>
        </Panel>
      )}

      {steps.length > 0 && (
        <Panel title={t("overview.nextSteps")}>
          <ul className="-mx-2 divide-y divide-border-default">
            {steps.map((step) => (
              <li key={step.key}>
                <Link href={step.href} className="flex items-center gap-4 rounded-xl px-2 py-3.5 transition-colors hover:bg-surface-muted">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink-900">{t(`overview.steps.${step.key}.title`)}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-ink-500">{t(`overview.steps.${step.key}.description`)}</span>
                  </span>
                  <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-ink-500" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title={t("overview.about")}>
        <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          {[
            [t("fields.kind"), t(`kinds.${org.kind}`)],
            [t("overview.location"), [org.city, org.state].filter(Boolean).join(", ")],
            [t("fields.sports"), org.sports.join(", ")],
            [t("overview.members"), String(members.count ?? 0)],
            [t("overview.teams"), String(teams.count ?? 0)],
            [t("overview.yourAccess"), t(`roles.${role}.hint`)],
          ].filter(([, value]) => value).map(([label, value]) => (
            <div key={label}><dt className="text-ink-500">{label}</dt><dd className="mt-0.5 font-medium break-words text-ink-900">{value}</dd></div>
          ))}
        </dl>
        {org.description && <p className="mt-5 max-w-2xl border-t border-border-default pt-5 text-sm leading-relaxed whitespace-pre-line text-ink-600">{org.description}</p>}
      </Panel>

      {role !== "owner" && <div><LeaveOrganisation orgId={org.id} userId={user.id} name={org.name} /></div>}
    </div>
  );
}
