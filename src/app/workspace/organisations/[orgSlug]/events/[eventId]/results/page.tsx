import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { PublishResults, ResultsForm, VerifyResultsForm } from "@/features/events/components/ResultsForm";
import { first, OUTCOMES, RESULT_SOURCES, resultText } from "@/features/events/labels";
import { getManagedEvent } from "@/features/events/queries";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, formatDateTime } from "@/lib/format-date";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: `${t("eventsModule.results.title")} | SportFo` };
}

interface Recorded { outcome: string; placement: number | null; mark: string | null }

export default async function ResultsPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/events/[eventId]/results">) {
  const [{ orgSlug, eventId }, query] = await Promise.all([params, searchParams]);
  const { org, event, supabase, user } = await getManagedEvent(orgSlug, eventId);
  const { t, locale } = await getServerTranslations();
  if (!["published", "completed"].includes(event.status) || new Date(event.starts_at) > new Date()) {
    return <EmptyState icon={Trophy} title={t("eventsModule.results.notYet")} description={t("eventsModule.results.notYetDescription")} />;
  }
  const base = `/workspace/organisations/${org.slug}/events/${event.id}/results`;
  const category = event.event_categories.find((item) => item.id === first(query.category)) ?? event.event_categories[0];
  const [registrants, sheet, results, changes, documents] = await Promise.all([
    supabase.rpc("get_event_registrants", { p_event: event.id, p_category: category.id, p_status: "confirmed", p_limit: 1000 }),
    supabase.from("event_result_sheets").select("*").eq("category_id", category.id).maybeSingle(),
    supabase.from("event_results").select("*").eq("category_id", category.id),
    supabase.from("event_result_changes").select("*").eq("category_id", category.id).order("changed_at", { ascending: false }).limit(50),
    supabase.from("member_documents").select("path, title").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const failure = registrants.error ?? sheet.error ?? results.error;
  if (failure) throw new Error(`Loading results failed: ${failure.message}`);
  const recorded = new Map((results.data ?? []).map((row) => [row.registration_id, row]));
  const people = registrants.data ?? [];
  const nameOf = (id: string) => people.find((person) => person.registration_id === id)?.display_name ?? "";
  const isPublished = sheet.data?.status === "published";
  const verification = sheet.data?.verification_status ?? "unverified";
  const canAskForCheck = isPublished && !["submitted", "under_review", "clarification", "verified"].includes(verification);

  return (
    <div className="flex flex-col gap-6">
      {event.event_categories.length > 1 && (
        <TabLinks label={t("eventsModule.results.category")} tabs={event.event_categories.map((item) => ({ href: `${base}?category=${item.id}`, label: item.name, active: item.id === category.id }))} />
      )}
      {people.length === 0 ? (
        <EmptyState icon={Trophy} title={t("eventsModule.results.nobody")} description={t("eventsModule.results.nobodyDescription")} />
      ) : (
        <Panel
          title={category.name}
          description={sheet.data ? (isPublished ? t("eventsModule.results.published", { date: formatDate(sheet.data.published_at, locale) }) : t("eventsModule.results.draft")) : undefined}
          action={recorded.size > 0 && !isPublished ? <PublishResults categoryId={category.id} /> : undefined}
        >
          <ResultsForm
            // Remount after a save so the fields show what was stored.
            key={`${category.id}-${sheet.data?.updated_at ?? ""}`}
            categoryId={category.id} isPublished={isPublished} source={sheet.data?.source ?? ""} sourceDetail={sheet.data?.source_detail ?? ""}
            sources={RESULT_SOURCES.map((value) => ({ value, label: t(`eventsModule.source.${value}`) }))}
            outcomes={OUTCOMES.map((value) => ({ value, label: t(`eventsModule.common.outcome.${value}`) }))}
            rows={people.map((person) => {
              const result = recorded.get(person.registration_id);
              return {
                id: person.registration_id, name: person.display_name, reference: person.reference, outcome: result?.outcome ?? "finished",
                placement: result?.placement ?? null, mark: result?.mark ?? null, note: result?.note ?? null,
              };
            })}
          />
        </Panel>
      )}
      {isPublished && (
        <Panel
          title={t("eventsModule.results.verifyStatus")}
          description={canAskForCheck ? t("eventsModule.results.verifyHelp") : undefined}
          action={<StatusPill status={verification} label={t(`workspace.status.${verification}`)} />}
        >
          {canAskForCheck && ((documents.data ?? []).length > 0 ? (
            <VerifyResultsForm categoryId={category.id} documents={documents.data ?? []} />
          ) : (
            <div className="flex flex-col items-start gap-3 text-sm text-ink-600">
              <p>{t("eventsModule.results.verifyNoDocuments")}</p>
              <Link href="/workspace/vault" className={buttonClass("secondary")}>{t("eventsModule.results.openVault")}</Link>
            </div>
          ))}
        </Panel>
      )}
      {(changes.data ?? []).length > 0 && (
        <Panel title={t("eventsModule.results.history")}>
          <ul className="-my-4 divide-y divide-border-default">
            {changes.data?.map((change) => {
              const before = change.before && resultText(t, change.before as unknown as Recorded);
              const after = change.after && resultText(t, change.after as unknown as Recorded);
              const key = before && after ? "historyEntry" : before ? "historyRemoved" : "historyAdded";
              return (
                <li key={change.id} className="py-4 text-sm">
                  <p className="font-medium text-ink-900">{nameOf(change.registration_id)}</p>
                  <p className="mt-0.5 text-ink-700">{t(`eventsModule.results.${key}`, { before: before || "", after: after || "" })}</p>
                  <p className="mt-0.5 text-ink-500">{change.reason} · {formatDateTime(change.changed_at, locale)}</p>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </div>
  );
}
