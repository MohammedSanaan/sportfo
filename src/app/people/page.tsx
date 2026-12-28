import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { DirectoryFilters } from "@/features/directory/components/DirectoryFilters";
import { PeopleList } from "@/features/directory/components/Lists";
import { Pagination } from "@/features/directory/components/Pagination";
import { hrefWith, pageParam, param } from "@/features/directory/params";
import { LISTABLE_ROLES, PEOPLE_KINDS, searchPeople } from "@/features/directory/people";
import { getServerTranslations } from "@/i18n/server";
import { getAccess } from "@/lib/access/get-access";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { getSports } from "@/lib/sports/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "People in sport | SportFo",
  description: "Find athletes, coaches and sports professionals who have chosen to be listed on SportFo.",
};

const PAGE_SIZE = 20;

export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const { options: sportOptions } = await getSports();
  const params = await searchParams;
  const filters = { q: param(params, "q"), kind: param(params, "kind"), sport: param(params, "sport"), state: param(params, "state") };
  const page = pageParam(params);
  const [{ t: translate }, access, { people, total, failed }] = await Promise.all([
    getServerTranslations(), getAccess(), createClient().then((supabase) => searchPeople(supabase, filters, page, PAGE_SIZE)),
  ]);
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const canList = !access.is_minor && access.registrations.some((type) => (LISTABLE_ROLES as readonly string[]).includes(type));

  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <PageHeader
        title={t("people.title")}
        description={t("people.description")}
        actions={canList && <Link href="/people/listing" className={buttonClass("secondary")}>{t("people.yourListing")}</Link>}
      />
      <DirectoryFilters
        path="/people"
        searchLabel={t("people.search")}
        query={filters.q}
        selects={[
          { name: "kind", label: t("fields.role"), any: t("people.anyKind"), value: filters.kind, options: PEOPLE_KINDS.map((value) => ({ value, label: t(`people.kinds.${value}`) })) },
          { name: "sport", label: t("fields.sport"), any: t("directory.anySport"), value: filters.sport, options: sportOptions },
          { name: "state", label: t("fields.state"), any: t("directory.anyState"), value: filters.state, options: INDIA_STATES_AND_UTS },
        ]}
      />
      {failed ? <EmptyState icon={Users} title={t("directory.failedTitle")} description={t("directory.failedDescription")} />
        : people.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t("people.none")}
            description={t("directory.noResultsHint")}
            action={page > 1 ? <Link href={hrefWith("/people", filters)} className={buttonClass("secondary")}>{t("directory.firstPage")}</Link> : undefined}
          />
        ) : (
          <div className="flex flex-col gap-5">
            <p className="text-sm text-ink-500">{t(total === 1 ? "people.count" : "people.counts", { count: total })}</p>
            <PeopleList people={people} />
            <Pagination path="/people" filters={filters} page={page} totalPages={Math.ceil(total / PAGE_SIZE)} />
          </div>
        )}
      <p className="text-sm leading-relaxed text-ink-500">{t("people.privacy")}</p>
    </Container>
  );
}
