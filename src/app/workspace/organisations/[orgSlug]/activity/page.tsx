import type { Metadata } from "next";
import { History } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { Panel } from "@/components/workspace/Panel";
import { Pagination } from "@/features/directory/components/Pagination";
import { pageParam } from "@/features/directory/params";
import { requireOrg } from "@/features/organisations/get-org";
import { MANAGER_ROLES } from "@/features/organisations/roles";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Activity | SportFo" };

const PAGE_SIZE = 20;

export default async function ActivityPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/activity">) {
  const { orgSlug } = await params;
  const page = pageParam(await searchParams);
  const { org, supabase } = await requireOrg(orgSlug, MANAGER_ROLES);
  const { t: translate, locale } = await getServerTranslations();
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const { data, error, count } = await supabase
    .from("audit_events").select("id, actor_id, action, entity_type, entity_id, reason, metadata, created_at", { count: "exact" })
    .eq("org_id", org.id).order("created_at", { ascending: false }).order("id", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  // Past the last page PostgREST answers "range not satisfiable".
  if (error && error.code !== "PGRST103") throw new Error(`Loading activity failed: ${error.message}`);
  const events = data ?? [];
  const cards = await getMemberCards(supabase, events.flatMap((event) => [event.actor_id, event.entity_type === "organisation_member" ? event.entity_id : null]));
  const nameOf = (id: string | null) => (id && cards.get(id)?.displayName) || t("someone");

  // Other modules log against the organisation too; an action without its
  // own sentence is shown as readable words instead of a code.
  function describe(action: string): string {
    const key = `organisationsModule.activity.actions.${action.replace(".", "_")}`;
    const label = translate(key);
    if (label !== key) return label;
    const words = action.replace(/[._]/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  }

  if (events.length === 0) return <><h1 className="sr-only">{t("tabs.activity")}</h1><EmptyState icon={History} title={t("activity.emptyTitle")} description={t("activity.emptyDescription")} /></>;
  return (
    <>
      <h1 className="sr-only">{t("tabs.activity")}</h1>
      <Panel title={t("activity.title")} description={t("activity.description")}>
        <ul className="divide-y divide-border-default">
          {events.map((event) => {
            const metadata = (event.metadata ?? {}) as Record<string, unknown>;
            const about = event.entity_type === "organisation_member" && event.entity_id !== event.actor_id ? nameOf(event.entity_id) : null;
            const role = [metadata.role ?? metadata.to].find((value) => typeof value === "string") as string | undefined;
            const named = [metadata.team ?? metadata.name ?? metadata.title].find((value) => typeof value === "string") as string | undefined;
            const details = [about, role && event.action.startsWith("member.") ? t(`roles.${role}.label`) : null, named, event.reason].filter(Boolean).join(" · ");
            return (
              <li key={event.id} className="flex flex-col gap-1 py-3.5 text-sm first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <p className="font-medium text-ink-900">{describe(event.action)}</p>
                  {details && <p className="mt-0.5 break-words text-ink-600">{details}</p>}
                </div>
                <p className="shrink-0 text-ink-500 sm:text-right">{nameOf(event.actor_id)} · <time dateTime={event.created_at}>{formatDateTime(event.created_at, locale)}</time></p>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Pagination path={`/workspace/organisations/${org.slug}/activity`} page={page} totalPages={Math.ceil((count ?? 0) / PAGE_SIZE)} />
    </>
  );
}
