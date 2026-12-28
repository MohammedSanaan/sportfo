import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, ChevronRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { ToastProvider } from "@/components/workspace/Toaster";
import { sportSlug, findSport } from "@/features/directory/sports";
import { FollowButton } from "@/features/network/FollowButton";
import { OrgLogo } from "@/features/organisations/components/OrgLogo";
import { effectiveVerification } from "@/features/organisations/verification";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

const loadOrganisation = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organisations")
    .select("id, slug, name, kind, tagline, description, sports, city, state, country, website, logo_path, verification_status, verified_at, verified_until, created_at")
    .eq("slug", slug).eq("is_public", true).eq("status", "active").maybeSingle();
  if (error) throw new Error(`Loading organisation failed: ${error.message}`);
  return data;
});

export async function generateMetadata({ params }: PageProps<"/organisations/[slug]">): Promise<Metadata> {
  const org = await loadOrganisation((await params).slug);
  return org ? { title: `${org.name} | SportFo`, description: org.tagline ?? undefined } : { title: "Organisation not found | SportFo" };
}

export default async function OrganisationPublicPage({ params }: PageProps<"/organisations/[slug]">) {
  const org = await loadOrganisation((await params).slug);
  if (!org) notFound();
  const [supabase, user, { t: translate, locale }] = await Promise.all([createClient(), getAuthUser(), getServerTranslations()]);
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const [{ data: teams, error }, follow] = await Promise.all([
    supabase
      .from("organisation_teams").select("id, name, sport, age_group, description")
      .eq("org_id", org.id).eq("is_public", true).eq("status", "active").order("name").limit(50),
    user ? supabase.from("follows").select("id").eq("follower_id", user.id).eq("followed_org_id", org.id).maybeSingle() : null,
  ]);
  if (error) console.error("Loading public teams failed:", error);
  const verified = effectiveVerification(org, todayInIndia()) === "verified";

  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <OrgLogo path={org.logo_path} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-balance break-words text-ink-900 sm:text-3xl">{org.name}</h1>
          {org.tagline && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-600">{org.tagline}</p>}
          <p className="mt-2 text-sm text-ink-500">{[t(`kinds.${org.kind}`), [org.city, org.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</p>
          <p className={verified ? "mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800" : "mt-3 text-sm text-ink-500"}>
            {verified && <BadgeCheck aria-hidden className="h-4 w-4" />}{translate(verified ? "workspace.verified" : "workspace.notVerified")}
          </p>
        </div>
        {user && (
          <ToastProvider>
            <div className="flex flex-wrap gap-2.5">
              <FollowButton orgId={org.id} following={Boolean(follow?.data)} />
              <ReportButton entityType="organisation" entityId={org.id} />
            </div>
          </ToastProvider>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={t("public.about")}>
            <p className="max-w-prose text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{org.description ?? t("public.noDescription")}</p>
          </Panel>
          {(teams ?? []).length > 0 && (
            <Panel title={t("teams.title")}>
              <ul className="divide-y divide-border-default">
                {(teams ?? []).map((team) => (
                  <li key={team.id} className="py-3.5 first:pt-0 last:pb-0">
                    <p className="font-semibold break-words text-ink-900">{team.name}</p>
                    <p className="mt-0.5 text-sm text-ink-500">{[team.sport, team.age_group].filter(Boolean).join(" · ")}</p>
                    {team.description && <p className="mt-1.5 text-sm leading-relaxed break-words text-ink-600">{team.description}</p>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title={t("public.listings")}>
            <ul className="-mx-2 divide-y divide-border-default">
              {["opportunities", "jobs", "events"].map((section) => (
                <li key={section}>
                  <Link href={`/${section}?org=${org.slug}`} className="flex min-h-12 items-center justify-between gap-4 rounded-xl px-2 py-3 text-sm font-medium text-ink-800 transition-colors hover:bg-surface-muted">
                    {t(`public.${section}`)}<ChevronRight aria-hidden className="h-4 w-4 text-ink-500" />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title={t("public.verification")}>
            <p className="text-sm leading-relaxed text-ink-600">
              {!verified ? t("public.notVerified") : org.verified_at ? t("public.verifiedOn", { date: formatDate(org.verified_at, locale) }) : t("public.verifiedNoDate")}
            </p>
            {verified && org.verified_until && <p className="mt-2 text-sm text-ink-600">{t("public.verifiedUntil", { date: formatDate(org.verified_until, locale) })}</p>}
            {verified && <p className="mt-2 text-sm leading-relaxed text-ink-500">{t("public.notEndorsement")}</p>}
          </Panel>
          <Panel title={t("public.details")}>
            <dl className="flex flex-col gap-4 text-sm">
              {org.sports.length > 0 && (
                <div>
                  <dt className="text-ink-500">{t("fields.sports")}</dt>
                  <dd className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    {org.sports.map((sport) => findSport(sportSlug(sport))
                      ? <Link key={sport} href={`/sports/${sportSlug(sport)}`} className="py-1 font-medium text-brand-700 hover:underline">{sport}</Link>
                      : <span key={sport} className="py-1 font-medium text-ink-900">{sport}</span>)}
                  </dd>
                </div>
              )}
              {org.website && (
                <div>
                  <dt className="text-ink-500">{t("fields.website")}</dt>
                  <dd className="mt-1"><a href={org.website} target="_blank" rel="noopener noreferrer nofollow ugc" className="font-medium break-all text-brand-700 hover:underline">{org.website.replace(/^https?:\/\//, "")}</a></dd>
                </div>
              )}
              <div><dt className="text-ink-500">{t("public.joined")}</dt><dd className="mt-1 font-medium text-ink-900">{formatDate(org.created_at, locale)}</dd></div>
            </dl>
          </Panel>
        </div>
      </div>
    </Container>
  );
}
