import Link from "next/link";
import { Users } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { EmptyState } from "@/components/workspace/EmptyState";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { getMemberCards } from "@/lib/access/member-cards";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format-date";
import { OPEN_STAGES, PAGE_SIZE, type Stage } from "../constants";
import { getTalentStrings } from "../strings-server";
import { Pager } from "./Pager";
import { MoveEntry } from "./PipelineForms";

interface BoardProps {
  supabase: SupabaseClient<Database>;
  owner: { orgId: string } | { scoutId: string };
  basePath: string;
  searchHref: string;
  canManage: boolean;
  view: "open" | "closed";
  page: number;
}

const OPEN_LIMIT = 300;
const OUTCOME_TONE = { selected: "success", not_selected: "neutral", withdrawn: "neutral" } as const;

export async function PipelineBoard({ supabase, owner, basePath, searchHref, canManage, view, page }: BoardProps) {
  const { m, locale } = await getTalentStrings();
  const scope = "orgId" in owner ? (["org_id", owner.orgId] as const) : (["scout_id", owner.scoutId] as const);
  const closed = view === "closed";
  let query = supabase.from("talent_pipeline_entries")
    .select("id, athlete_user_id, sport, stage, outcome, updated_at, talent_invitations(status), talent_assessments(status)", { count: "exact" })
    .eq(scope[0], scope[1]).order("updated_at", { ascending: false });
  query = closed ? query.eq("stage", "outcome").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1) : query.neq("stage", "outcome").limit(OPEN_LIMIT);
  const { data, error, count } = await query;
  if (error) console.error("load pipeline failed:", error);
  const people = await getMemberCards(supabase, (data ?? []).map((entry) => entry.athlete_user_id));
  const name = (id: string) => people.get(id)?.displayName ?? m("person");

  return (
    <>
      <TabLinks label={m("pipeline.viewLabel")} tabs={[
        { href: basePath, label: m("pipeline.open"), active: !closed },
        { href: `${basePath}?view=closed`, label: m("pipeline.closed"), active: closed },
      ]} />
      {error ? <p role="alert" className="text-sm text-red-700">{m("errors.load")}</p>
        : !data?.length ? (
          <EmptyState icon={Users} title={m(closed ? "pipeline.closedEmpty" : "pipeline.empty")} description={m(closed ? "pipeline.closedEmptyHint" : "pipeline.emptyHint")}
            action={!closed && canManage ? <Link href={searchHref} className={buttonClass()}>{m("search.find")}</Link> : undefined} />
        ) : closed ? (
          <>
            <ul className="divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
              {data.map((entry) => (
                <li key={entry.id}>
                  <Link href={`${basePath}/${entry.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted">
                    <span><span className="block text-[15px] font-semibold text-ink-900">{name(entry.athlete_user_id)}</span><span className="text-sm text-ink-500">{entry.sport} · {formatDate(entry.updated_at, locale)}</span></span>
                    <StatusPill status={entry.outcome ?? ""} tone={OUTCOME_TONE[entry.outcome as keyof typeof OUTCOME_TONE]} label={m(`outcomes.${entry.outcome}`)} />
                  </Link>
                </li>
              ))}
            </ul>
            <Pager page={page} total={count ?? 0} size={PAGE_SIZE} path={basePath} params={{ view: "closed" }} />
          </>
        ) : (
          <>
            {(count ?? 0) > OPEN_LIMIT && <p className="text-sm text-ink-600">{m("pipeline.limited", { count: OPEN_LIMIT })}</p>}
            {/* Columns side by side on wide screens; one grouped list on phones. */}
            <div className="grid gap-7 lg:grid-cols-5 lg:gap-3">
              {OPEN_STAGES.map((stage) => {
                const entries = data.filter((entry) => entry.stage === stage);
                return (
                  <section key={stage} aria-labelledby={`stage-${stage}`} className={cn("min-w-0 lg:rounded-2xl lg:bg-slate-100/70 lg:p-2.5", !entries.length && "max-lg:hidden")}>
                    <h2 id={`stage-${stage}`} className="mb-2.5 flex items-baseline justify-between gap-2 px-1.5 pt-1 text-sm font-semibold text-ink-800">{m(`stages.${stage}`)}<span className="font-normal text-ink-500 tabular-nums">{entries.length}</span></h2>
                    <ul className="flex flex-col gap-2">
                      {entries.map((entry) => {
                        const open = entry.talent_invitations.find((invitation) => invitation.status === "pending" || invitation.status === "accepted")?.status;
                        return (
                          <li key={entry.id} className="rounded-xl border border-border-default bg-surface px-3.5 pt-3 pb-1">
                            <Link href={`${basePath}/${entry.id}`} className="flex min-h-11 items-center rounded text-[15px] leading-snug font-semibold break-words text-ink-900 hover:text-brand-700">{name(entry.athlete_user_id)}</Link>
                            <p className="mt-0.5 text-sm text-ink-500">{entry.sport}</p>
                            {open && <p className="mt-1 text-sm font-medium text-ink-700">{m(open === "accepted" ? "pipeline.accepted" : "pipeline.waiting")}</p>}
                            {canManage ? (
                              <MoveEntry compact entryId={entry.id} name={name(entry.athlete_user_id)} stage={stage as Stage} hasSubmittedAssessment={entry.talent_assessments.some((assessment) => assessment.status === "submitted")} openInvitation={(open as "pending" | "accepted" | undefined) ?? null} />
                            ) : <span className="block h-2" />}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          </>
        )}
    </>
  );
}
