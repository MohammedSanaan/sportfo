import type { Metadata } from "next";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { DirectoryFilters } from "@/features/directory/components/DirectoryFilters";
import { OrganisationList } from "@/features/directory/components/Lists";
import { Pagination } from "@/features/directory/components/Pagination";
import { searchOrganisations } from "@/features/directory/organisations";
import { hrefWith, pageParam, param } from "@/features/directory/params";
import { ORG_KINDS } from "@/features/organisations/validation";
import { getServerTranslations } from "@/i18n/server";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { getSports } from "@/lib/sports/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sports organisations | SportFo",
  description: "Find academies, clubs, schools, federations and other sports organisations on SportFo, and see which ones are verified.",
};

const PAGE_SIZE = 20;

export default async function OrganisationsDirectoryPage({ searchParams }: PageProps<"/organisations">) {
  const { options: sportOptions } = await getSports();
  const params = await searchParams;
  const filters = { q: param(params, "q"), kind: param(params, "kind"), sport: param(params, "sport"), state: param(params, "state"), verified: param(params, "verified") === "1" ? "1" : "" };
  const page = pageParam(params);
  const { t: translate } = await getServerTranslations();
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const { organisations, total, failed } = await searchOrganisations(await createClient(), { ...filters, verified: filters.verified === "1" }, page, PAGE_SIZE);

  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <PageHeader title={t("directory.organisationsTitle")} description={t("directory.organisationsDescription")} />
      <DirectoryFilters
        path="/organisations"
        searchLabel={t("directory.searchOrganisations")}
        query={filters.q}
        selects={[
          { name: "kind", label: t("fields.kind"), any: t("directory.anyKind"), value: filters.kind, options: ORG_KINDS.map((value) => ({ value, label: t(`kinds.${value}`) })) },
          { name: "sport", label: t("fields.sport"), any: t("directory.anySport"), value: filters.sport, options: sportOptions },
          { name: "state", label: t("fields.state"), any: t("directory.anyState"), value: filters.state, options: INDIA_STATES_AND_UTS },
        ]}
        checkbox={{ name: "verified", label: t("directory.verifiedOnly"), checked: filters.verified === "1" }}
      />
      {failed ? <EmptyState icon={Building2} title={t("directory.failedTitle")} description={t("directory.failedDescription")} />
        : organisations.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={t("directory.noOrganisations")}
            description={t("directory.noResultsHint")}
            action={page > 1 ? <Link href={hrefWith("/organisations", filters)} className={buttonClass("secondary")}>{t("directory.firstPage")}</Link> : undefined}
          />
        ) : (
          <div className="flex flex-col gap-5">
            <p className="text-sm text-ink-500">{t(total === 1 ? "directory.organisation" : "directory.organisations", { count: total })}</p>
            <OrganisationList organisations={organisations} />
            <p className="text-sm leading-relaxed text-ink-500">{t("directory.verifiedMeaning")}</p>
            <Pagination path="/organisations" filters={filters} page={page} totalPages={Math.ceil(total / PAGE_SIZE)} />
          </div>
        )}
    </Container>
  );
}
