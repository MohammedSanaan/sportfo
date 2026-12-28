import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { requireOrg } from "@/features/organisations/get-org";
import { isUuid } from "@/features/services/options";
import { getServerTranslations } from "@/i18n/server";
import { formatInr } from "@/lib/format-inr";

export const metadata: Metadata = { title: "Impact report | SportFo" };

interface Breakdown { groups: Array<{ group: string; people: number }>; other: number | null }
interface Impact {
  budget_inr: number; applicants: number | null; supported: number | null; suppressed: boolean;
  committed_inr?: number; received_inr?: number; allocated_inr?: number; utilised_inr?: number;
  by_need?: Breakdown; by_sport?: Breakdown; by_state?: Breakdown; by_age?: Breakdown;
}

export default async function ImpactPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/support/[programmeId]/impact">) {
  const { orgSlug, programmeId } = await params;
  const { org, supabase } = await requireOrg(orgSlug, ["owner", "admin"]);
  if (!isUuid(programmeId)) notFound();
  const { data: programme } = await supabase.from("support_programmes").select("title").eq("id", programmeId).eq("org_id", org.id).maybeSingle();
  if (!programme) notFound();
  const { data, error } = await supabase.rpc("support_impact", { p_programme: programmeId });
  if (error) throw new Error(`Loading impact failed: ${error.message}`);
  const impact = data as unknown as Impact;
  const { t } = await getServerTranslations();
  const people = (value: number | null) => (value === null ? t("supportModule.impact.fewer") : String(value));
  const figures: Array<[string, string]> = [["applicants", people(impact.applicants)], ["supported", people(impact.supported)], ["budget", formatInr(impact.budget_inr)]];
  for (const key of ["committed", "received", "allocated", "utilised"] as const) {
    const amount = impact[`${key}_inr`];
    if (amount !== undefined) figures.push([key, formatInr(amount)]);
  }
  const label = (kind: string, group: string) => kind === "need" ? t(`supportModule.needs.${group}`) : kind === "age" ? t(`supportModule.impact.ages.${group}`) : group === "Not stated" ? t("supportModule.application.notStated") : group;
  const breakdowns = ([["need", impact.by_need], ["sport", impact.by_sport], ["state", impact.by_state], ["age", impact.by_age]] as const).filter((item): item is [(typeof item)[0], Breakdown] => item[1] !== undefined);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("supportModule.impact.title")} description={t("supportModule.impact.description")} back={{ href: `/workspace/organisations/${orgSlug}/support/${programmeId}`, label: programme.title }} />
      <Panel title={t("supportModule.impact.totals")}>
        <dl className="divide-y divide-border-default">
          {figures.map(([key, value]) => (
            <div key={key} className="flex items-baseline justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0"><dt className="text-ink-600">{t(`supportModule.impact.${key}`)}</dt><dd className="font-semibold text-ink-900 tabular-nums">{value}</dd></div>
          ))}
        </dl>
        {(impact.suppressed || impact.supported === 0) && <p className="mt-5 rounded-xl bg-surface-muted px-4 py-3 text-sm leading-relaxed text-ink-600">{t(impact.suppressed ? "supportModule.impact.suppressed" : "supportModule.impact.none")}</p>}
      </Panel>
      {breakdowns.length > 0 && (
        <Panel title={t("supportModule.impact.breakdown")} description={t("supportModule.impact.breakdownHelp")}>
          <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {breakdowns.map(([kind, breakdown]) => (
              <section key={kind}>
                <h3 className="text-sm font-semibold text-ink-900">{t(`supportModule.impact.by.${kind}`)}</h3>
                <dl className="mt-2 divide-y divide-border-default text-sm">
                  {breakdown.groups.map((row) => <div key={row.group} className="flex justify-between gap-4 py-2"><dt className="text-ink-600">{label(kind, row.group)}</dt><dd className="font-medium text-ink-900 tabular-nums">{row.people}</dd></div>)}
                  {breakdown.other !== null && <div className="flex justify-between gap-4 py-2"><dt className="text-ink-600">{t("supportModule.impact.other")}</dt><dd className="font-medium text-ink-900 tabular-nums">{breakdown.other}</dd></div>}
                </dl>
              </section>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
