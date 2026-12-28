import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { DisciplineDialog, SportDialog } from "@/features/admin-console/components/TaxonomyForms";
import { requireStaff } from "@/features/admin-console/guard";
import { isUuid } from "@/features/admin-console/query";
import { getCategories } from "@/features/admin-console/taxonomy";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Sport | SportFo" };

export default async function TaxonomySportPage({ params }: PageProps<"/admin/taxonomy/[id]">) {
  const { id } = await params;
  const [{ supabase, allowed }, { t }] = await Promise.all([requireStaff(`/admin/taxonomy/${id}`, "admin"), getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  if (!isUuid(id)) notFound();
  const [{ data: sport, error }, categories] = await Promise.all([
    supabase.from("taxonomy_sports").select("*, taxonomy_disciplines(*)").eq("id", id).order("name", { referencedTable: "taxonomy_disciplines" }).maybeSingle(),
    getCategories(supabase),
  ]);
  if (error) throw error;
  if (!sport) notFound();
  const text = (key: string) => t(`adminModule.taxonomy.${key}`);
  return (
    <>
      <PageHeader
        title={sport.name} description={sport.categories.join(", ") || text("noCategory")} back={{ href: "/admin/taxonomy", label: text("title") }}
        actions={<SportDialog key={sport.updated_at} categories={categories} sport={{ id: sport.id, name: sport.name, categories: sport.categories, isActive: sport.is_active }} />}
      />
      {!sport.is_active && <StatusPill status="hidden" tone="neutral" label={text("hidden")} />}
      <Panel title={text("disciplines")} action={<DisciplineDialog sportId={sport.id} />} className="max-w-3xl">
        {sport.taxonomy_disciplines.length === 0 ? <p className="text-sm text-ink-600">{text("disciplinesEmpty")}</p> : (
          <ul className="divide-y divide-border-default">
            {sport.taxonomy_disciplines.map((discipline) => (
              <li key={discipline.id} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-900">{discipline.name}{!discipline.is_active && <StatusPill status="hidden" tone="neutral" label={text("hidden")} />}</p>
                <DisciplineDialog key={discipline.updated_at} sportId={sport.id} discipline={{ id: discipline.id, name: discipline.name, isActive: discipline.is_active }} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
