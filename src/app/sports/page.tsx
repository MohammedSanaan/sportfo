import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { DirectoryFilters } from "@/features/directory/components/DirectoryFilters";
import { param } from "@/features/directory/params";
import { searchSports, sportSlug } from "@/features/directory/sports";
import { getServerTranslations } from "@/i18n/server";
import { SPORT_CATEGORIES } from "@/lib/sports/catalog";
import { getDisciplines, getSports } from "@/lib/sports/server";

export const metadata: Metadata = {
  title: "Sports and disciplines | SportFo",
  description: "Browse every sport on SportFo by category, with its disciplines, athletes, organisations and opportunities.",
};

export default async function SportsPage({ searchParams }: PageProps<"/sports">) {
  const params = await searchParams;
  const query = param(params, "q");
  const category = param(params, "category");
  const { t: translate } = await getServerTranslations();
  const t = (key: string) => translate(`organisationsModule.${key}`);
  const [{ catalog }, disciplines] = await Promise.all([getSports(), getDisciplines()]);
  const sports = searchSports(query, category, catalog, disciplines ?? undefined);
  const categories = [...new Set([...SPORT_CATEGORIES, ...catalog.flatMap((entry) => entry.categories)])].sort((a, b) => a.localeCompare(b));
  // A sport with two categories is listed under both, so it's found either way.
  const groups = [
    ...categories.filter((name) => !category || name === category).map((name) => ({ name, sports: sports.filter((entry) => entry.categories.includes(name)) })),
    { name: t("sports.other"), sports: sports.filter((entry) => entry.categories.length === 0) },
  ].filter((group) => group.sports.length > 0);

  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <PageHeader title={t("sports.title")} description={t("sports.description")} />
      <DirectoryFilters
        path="/sports"
        searchLabel={t("sports.search")}
        query={query}
        selects={[{ name: "category", label: t("sports.category"), any: t("sports.anyCategory"), value: category, options: categories.map((name) => ({ value: name, label: name })) }]}
      />
      {groups.length === 0 ? <EmptyState icon={Search} title={t("sports.none")} description={t("directory.noResultsHint")} /> : (
        <div className="flex flex-col divide-y divide-border-default">
          {groups.map((group) => (
            <section key={group.name} aria-label={group.name} className="grid gap-x-8 gap-y-3 py-6 first:pt-0 md:grid-cols-[13rem_1fr]">
              <h2 className="text-base font-semibold tracking-tight text-ink-900">{group.name}</h2>
              <ul className="grid gap-x-6 min-[420px]:grid-cols-2 lg:grid-cols-3">
                {group.sports.map((entry) => (
                  <li key={entry.sport}><Link href={`/sports/${sportSlug(entry.sport)}`} className="flex min-h-11 items-center text-sm text-ink-700 hover:text-brand-700 hover:underline">{entry.sport}</Link></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Container>
  );
}
