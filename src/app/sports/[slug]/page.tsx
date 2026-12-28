import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { OrganisationList, PeopleList } from "@/features/directory/components/Lists";
import { searchOrganisations } from "@/features/directory/organisations";
import { hrefWith } from "@/features/directory/params";
import { searchPeople } from "@/features/directory/people";
import { findSport, sportDetails, sportSlug } from "@/features/directory/sports";
import { getServerTranslations } from "@/i18n/server";
import { getDisciplines, getSports } from "@/lib/sports/server";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/sports/[slug]">): Promise<Metadata> {
  const entry = findSport((await params).slug, (await getSports()).catalog);
  return entry ? { title: `${entry.sport} | SportFo`, description: `Athletes, organisations, opportunities and events in ${entry.sport} on SportFo.` } : { title: "Sport not found | SportFo" };
}

const PREVIEW = 5;

export default async function SportPage({ params }: PageProps<"/sports/[slug]">) {
  const entry = findSport((await params).slug, (await getSports()).catalog);
  if (!entry) notFound();
  const { sport, categories, disciplines, related } = sportDetails(entry, (await getSports()).catalog, (await getDisciplines()) ?? undefined);
  const supabase = await createClient();
  const [people, organisations, { t: translate }] = await Promise.all([
    searchPeople(supabase, { sport }, 1, PREVIEW),
    searchOrganisations(supabase, { sport }, 1, PREVIEW),
    getServerTranslations(),
  ]);
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const allLink = (href: string, count: number) => count > PREVIEW && <Link href={href} className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-brand-700 hover:underline">{t("sports.seeAll", { count })}</Link>;

  return (
    <Container className="flex flex-col gap-10 py-10 sm:py-14">
      <PageHeader title={sport} description={categories.join(", ") || undefined} back={{ href: "/sports", label: t("sports.title") }} />
      {disciplines.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-ink-900">{t("sports.disciplines")}</h2>
          <p className="max-w-3xl text-[15px] leading-relaxed text-ink-600">{disciplines.join(", ")}</p>
        </section>
      )}
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-10">
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-ink-900">{t("sports.people")}</h2>
            {people.people.length > 0 ? <PeopleList people={people.people} /> : <p className="text-sm text-ink-500">{t(people.failed ? "directory.failedTitle" : "sports.noPeople", { sport })}</p>}
            {allLink(hrefWith("/people", { sport }), people.total)}
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-ink-900">{t("sports.organisations")}</h2>
            {organisations.organisations.length > 0 ? <OrganisationList organisations={organisations.organisations} /> : <p className="text-sm text-ink-500">{t(organisations.failed ? "directory.failedTitle" : "sports.noOrganisations", { sport })}</p>}
            {allLink(hrefWith("/organisations", { sport }), organisations.total)}
          </section>
        </div>
        <Panel title={t("sports.explore")}>
          <ul className="-mx-2 divide-y divide-border-default">
            {["opportunities", "jobs", "events"].map((section) => (
              <li key={section}>
                <Link href={hrefWith(`/${section}`, { sport })} className="flex min-h-12 items-center justify-between gap-4 rounded-xl px-2 py-3 text-sm font-medium text-ink-800 transition-colors hover:bg-surface-muted">
                  {t(`public.${section}`)}<ChevronRight aria-hidden className="h-4 w-4 text-ink-500" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {related.length > 0 && (
        <section className="flex flex-col gap-2 border-t border-border-default pt-8">
          <h2 className="text-lg font-semibold tracking-tight text-ink-900">{t("sports.related")}</h2>
          <ul className="flex flex-wrap gap-x-6">
            {related.map((other) => <li key={other.sport}><Link href={`/sports/${sportSlug(other.sport)}`} className="flex min-h-11 items-center text-sm text-ink-700 hover:text-brand-700 hover:underline">{other.sport}</Link></li>)}
          </ul>
        </section>
      )}
    </Container>
  );
}
