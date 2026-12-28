import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { LoadError } from "@/features/admin-console/components/Facts";
import { FilterBar } from "@/features/admin-console/components/FilterBar";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { Pagination } from "@/features/admin-console/components/Pagination";
import { durationText } from "@/features/admin-console/format";
import { requireStaff } from "@/features/admin-console/guard";
import { getOperations } from "@/features/admin-console/operations";
import { oneOf, pageNumber, PAGE_SIZE } from "@/features/admin-console/query";
import { claimLabelKey, hoursSince } from "@/features/verification/claims";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";

export const metadata: Metadata = { title: "Verification queue | SportFo" };

const STATUSES: Record<string, string[] | null> = {
  waiting: ["submitted", "under_review"], clarification: ["clarification"], verified: ["verified"], rejected: ["rejected"], ended: ["revoked", "expired", "withdrawn"], all: null,
};
const TYPES = ["achievement", "sporting_record", "identity", "date_of_birth", "qualification", "organisation", "guardian", "service_credential", "assessor", "scout", "event_result"];

export default async function VerificationQueuePage({ searchParams }: PageProps<"/admin/verification">) {
  const [{ user, supabase, allowed }, params, { t }] = await Promise.all([requireStaff("/admin/verification", "reviewer"), searchParams, getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const status = oneOf(params.status, Object.keys(STATUSES), "waiting");
  const type = oneOf(params.type, TYPES, "");
  const assigned = oneOf(params.assigned, ["me", "nobody"], "");
  const page = pageNumber(params.page);

  // Badges past their end date are closed before the queue is read.
  const sweep = await supabase.rpc("sweep_expired_verifications");
  if (sweep.error) console.error("sweep_expired_verifications failed:", sweep.error);

  let query = supabase.from("verification_requests").select("id, requester_id, subject_type, subject_id, title, status, assigned_to, created_at", { count: "exact" });
  const statuses = STATUSES[status];
  if (statuses) query = query.in("status", statuses);
  if (type === "date_of_birth") query = query.eq("subject_type", "identity").like("subject_id", "dob:%");
  else if (type === "identity") query = query.eq("subject_type", "identity").not("subject_id", "like", "dob:%");
  else if (type) query = query.eq("subject_type", type);
  if (assigned === "me") query = query.eq("assigned_to", user.id);
  if (assigned === "nobody") query = query.is("assigned_to", null);
  const isQueue = status === "waiting" || status === "clarification";
  const [{ data, count, error }, operations] = await Promise.all([
    query.order("created_at", { ascending: isQueue }).order("id").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    getOperations(supabase),
  ]);
  if (error) console.error("verification queue failed:", error);
  const requests = data ?? [];
  const cards = await getMemberCards(supabase, requests.flatMap((request) => [request.requester_id, request.assigned_to]));
  const slaHours = (operations?.sla.verification_days ?? 3) * 24;
  const text = (key: string) => t(`adminModule.verification.${key}`);

  return (
    <>
      <PageHeader title={text("title")} description={text("description")} />
      <FilterBar
        path="/admin/verification"
        filtered={status !== "waiting" || type !== "" || assigned !== ""}
        selects={[
          { name: "status", label: text("filters.status"), value: status, options: Object.keys(STATUSES).map((value) => ({ value, label: text(`statuses.${value}`) })) },
          { name: "type", label: text("filters.type"), value: type, options: [{ value: "", label: t("adminModule.any") }, ...TYPES.map((value) => ({ value, label: t(`verificationModule.types.${value}`) }))] },
          { name: "assigned", label: text("filters.assigned"), value: assigned, options: [{ value: "", label: text("assigned.anyone") }, { value: "me", label: text("assigned.me") }, { value: "nobody", label: text("assigned.nobody") }] },
        ]}
      />
      {error ? <LoadError message={t("adminModule.loadError")} /> : requests.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={text("empty")} description={text("emptyHint")} />
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
          {requests.map((request) => {
            const hours = hoursSince(request.created_at);
            const waiting = request.status === "submitted" || request.status === "under_review";
            const assignee = request.assigned_to === user.id ? t("adminModule.assignee.you")
              : request.assigned_to ? t("adminModule.assignee.other", { name: cards.get(request.assigned_to)?.displayName ?? t("adminModule.someone") }) : t("adminModule.assignee.nobody");
            return (
              <li key={request.id}>
                <Link href={`/admin/verification/${request.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600">
                  <div className="grid min-w-0 flex-1 gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold break-words text-ink-900">{request.title}</p>
                      <p className="mt-1 text-sm text-ink-500">
                        {t(claimLabelKey(request.subject_type, request.subject_id))} · {cards.get(request.requester_id)?.displayName ?? t("adminModule.someone")}
                        {(isQueue || request.assigned_to) && <> · {assignee}</>}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 md:justify-end">
                      {waiting && <span className="text-sm text-ink-600 tabular-nums">{t("adminModule.waited", { duration: durationText(hours, t) })}</span>}
                      {waiting && hours > slaHours && <StatusPill status="overdue" tone="danger" label={t("adminModule.overdue")} />}
                      <StatusPill status={request.status} label={t(`workspace.status.${request.status}`)} />
                    </div>
                  </div>
                  <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} path="/admin/verification" params={{ status: status === "waiting" ? undefined : status, type, assigned }} />
    </>
  );
}
