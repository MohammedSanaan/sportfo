import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { LoadError } from "@/features/admin-console/components/Facts";
import { FilterBar, FilterInput } from "@/features/admin-console/components/FilterBar";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { Pagination } from "@/features/admin-console/components/Pagination";
import { SportDialog } from "@/features/admin-console/components/TaxonomyForms";
import { requireStaff } from "@/features/admin-console/guard";
import { getCategories } from "@/features/admin-console/taxonomy";
import { oneOf, pageNumber, PAGE_SIZE, param } from "@/features/admin-console/query";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Sports list | SportFo" };

export default async function TaxonomyPage({ searchParams }: PageProps<"/admin/taxonomy">) {
  const [{ supabase, allowed }, params, { t }] = await Promise.all([requireStaff("/admin/taxonomy", "admin"), searchParams, getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const q = param(params.q).slice(0, 80);
  const status = oneOf(params.status, ["active", "hidden"], "");
  const page = pageNumber(params.page);
  const categories = await getCategories(supabase);
  const category = oneOf(params.category, categories, "");
  let query = supabase.from("taxonomy_sports").select("*, taxonomy_disciplines(count)", { count: "exact" });
  if (q) query = query.ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  if (status) query = query.eq("is_active", status === "active");
  if (category) query = query.contains("categories", [category]);
  const { data, count, error } = await query.order("name").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) console.error("taxonomy failed:", error);
  const sports = data ?? [];
  const text = (key: string, vars?: Record<string, number>) => t(`adminModule.taxonomy.${key}`, vars);

  return (
    <>
      <PageHeader title={text("title")} description={text("description")} actions={<SportDialog categories={categories} />} />
      <FilterBar
        path="/admin/taxonomy" filtered={q !== "" || status !== "" || category !== ""}
        selects={[
          { name: "category", label: text("category"), value: category, options: [{ value: "", label: t("adminModule.any") }, ...categories.map((value) => ({ value, label: value }))] },
          { name: "status", label: text("status"), value: status, options: [{ value: "", label: text("statuses.all") }, { value: "active", label: text("statuses.active") }, { value: "hidden", label: text("statuses.hidden") }] },
        ]}
      >
        <FilterInput name="q" label={text("search")} value={q} className="sm:w-64" />
      </FilterBar>
      {error ? <LoadError message={t("adminModule.loadError")} /> : sports.length === 0 ? <EmptyState icon={Trophy} title={text("empty")} description={text("emptyHint")} /> : (
        <ul className="divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
          {sports.map((sport) => {
            const disciplines = sport.taxonomy_disciplines[0]?.count ?? 0;
            return (
              <li key={sport.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink-900">
                    <Link href={`/admin/taxonomy/${sport.id}`} className="break-words hover:text-brand-700 hover:underline">{sport.name}</Link>
                    {!sport.is_active && <StatusPill status="hidden" tone="neutral" label={text("hidden")} />}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-500">
                    {sport.categories.join(", ") || text("noCategory")} · {disciplines === 0 ? text("noDisciplines") : disciplines === 1 ? text("oneDiscipline") : text("disciplineCount", { count: disciplines })}
                  </p>
                </div>
                <SportDialog key={sport.updated_at} categories={categories} sport={{ id: sport.id, name: sport.name, categories: sport.categories, isActive: sport.is_active }} />
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} path="/admin/taxonomy" params={{ q, status, category }} />
    </>
  );
}
