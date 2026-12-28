import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { EmptyState } from "@/components/workspace/EmptyState";
import { StatusPill } from "@/components/workspace/StatusPill";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";
import { PAGE_SIZE } from "../constants";
import { getTalentStrings } from "../strings-server";
import { Pager } from "./Pager";

interface AssessmentListProps { supabase: SupabaseClient<Database>; scope: { assessorId: string } | { orgId: string }; path: string; page: number }

/** Work waiting for a decision first, then the most recent. */
export async function AssessmentList({ supabase, scope, path, page }: AssessmentListProps) {
  const { m, locale } = await getTalentStrings();
  const [column, value] = "orgId" in scope ? (["org_id", scope.orgId] as const) : (["assessor_id", scope.assessorId] as const);
  const { data, error, count } = await supabase.from("talent_assessments")
    .select("id, athlete_user_id, assessor_id, status, conflict_status, sport, due_on, assessed_on, amends_id, talent_rubric_versions(version, talent_rubrics(name)), talent_correction_requests(status)", { count: "exact" })
    .eq(column, value).neq("status", "cancelled").order("status").order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) { console.error("load assessments failed:", error); return <p role="alert" className="text-sm text-red-700">{m("errors.load")}</p>; }
  if (!data.length) return <EmptyState icon={ClipboardCheck} title={m("assess.listEmpty")} description={m("orgId" in scope ? "assess.orgListEmptyHint" : "assess.listEmptyHint")} />;
  const people = await getMemberCards(supabase, data.flatMap((item) => [item.athlete_user_id, item.assessor_id]));
  return (
    <>
      <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
        {data.map((item) => {
          const challenged = item.talent_correction_requests.some((request) => request.status === "open");
          const state = item.conflict_status === "declared" ? "conflict.needsDecision" : challenged ? "correction.open" : `assess.statuses.${item.status}`;
          return (
            <li key={item.id}>
              <Link href={`/workspace/talent/assessments/${item.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted">
                <span className="min-w-0"><span className="block text-[15px] font-semibold text-ink-900">{people.get(item.athlete_user_id)?.displayName ?? m("person")}</span>
                  <span className="text-sm text-ink-500">{[item.talent_rubric_versions?.talent_rubrics?.name, "orgId" in scope && item.assessor_id && people.get(item.assessor_id)?.displayName, item.assessed_on ? formatDate(item.assessed_on, locale) : item.due_on && m("assess.due", { date: formatDate(item.due_on, locale) }), item.amends_id && m("correction.isAmendment")].filter(Boolean).join(" · ")}</span></span>
                <StatusPill status={item.status} tone={item.conflict_status === "declared" || challenged ? "warning" : item.status === "submitted" ? "success" : "info"} label={m(state)} />
              </Link>
            </li>
          );
        })}
      </ul>
      <Pager page={page} total={count ?? 0} size={PAGE_SIZE} path={path} params={{}} />
    </>
  );
}
