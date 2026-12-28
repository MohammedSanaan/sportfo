import type { Metadata } from "next";
import Link from "next/link";
import { BriefcaseMedical } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { buttonClass } from "@/components/workspace/button-class";
import { Pagination, pageNumber } from "@/features/services/components/Pagination";
import { ServiceFilters, type ServiceFilterValues } from "@/features/services/components/ServiceFilters";
import { ServiceRow } from "@/features/services/components/ServiceRow";
import { getServerTranslations } from "@/i18n/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Services | SportFo",
  description: "Coaches, physiotherapists, nutritionists and other sports professionals, with clear prices and checked credentials.",
};

const PAGE_SIZE = 20;

export default async function ServicesPage({ searchParams }: PageProps<"/services">) {
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    const single = (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100);
    return single && single !== "all" ? single : undefined;
  };
  const filters: ServiceFilterValues = {
    q: read("q"), category: read("category"), sport: read("sport"), state: read("state"), city: read("city"), mode: read("mode"), verified: read("verified") === "1" ? "1" : undefined,
  };
  const page = pageNumber(read("page"));
  const [{ t }, supabase, user] = await Promise.all([getServerTranslations(), createClient(), getAuthUser()]);
  const { data, error } = await supabase.rpc("search_services", {
    p_q: filters.q, p_category: filters.category, p_sport: filters.sport, p_state: filters.state, p_city: filters.city, p_mode: filters.mode,
    p_verified: filters.verified === "1", p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) console.error("search_services failed:", error);
  const services = data ?? [];
  const total = services[0]?.total_count ?? 0;
  const isFiltered = Object.values(filters).some(Boolean);

  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <PageHeader
        title={t("servicesModule.browse.title")}
        description={t("servicesModule.browse.description")}
        actions={user && <Link href="/workspace/services" className={buttonClass("secondary")}>{t("servicesModule.browse.yours")}</Link>}
      />
      <ServiceFilters values={filters} />
      {error ? (
        <EmptyState icon={BriefcaseMedical} title={t("servicesModule.loadError")} description={t("servicesModule.loadErrorHelp")} />
      ) : services.length === 0 ? (
        <EmptyState
          icon={BriefcaseMedical}
          title={t(isFiltered || page > 1 ? "servicesModule.browse.noMatch" : "servicesModule.browse.empty")}
          description={t(isFiltered || page > 1 ? "servicesModule.browse.noMatchHelp" : "servicesModule.browse.emptyHelp")}
          action={(isFiltered || page > 1) && <Link href="/services" className={buttonClass("secondary")}>{t("workspace.clearFilters")}</Link>}
        />
      ) : (
        <section aria-label={t("servicesModule.browse.results")} className="flex flex-col gap-4">
          <p className="text-sm text-ink-500">{t(total === 1 ? "servicesModule.browse.countOne" : "servicesModule.browse.count", { count: total })}</p>
          <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {services.map((service) => <ServiceRow key={service.id} service={service} />)}
          </ul>
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} path="/services" params={{ ...filters }} />
        </section>
      )}
      <p className="text-sm leading-relaxed text-ink-500">{t("servicesModule.browse.trust")}</p>
    </Container>
  );
}
