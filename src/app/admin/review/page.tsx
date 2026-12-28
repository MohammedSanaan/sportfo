import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { LoadError } from "@/features/admin-console/components/Facts";
import { FilterBar } from "@/features/admin-console/components/FilterBar";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { Pagination } from "@/features/admin-console/components/Pagination";
import { ReviewDecision } from "@/features/admin-console/components/ReviewDecision";
import { durationText } from "@/features/admin-console/format";
import { requireStaff } from "@/features/admin-console/guard";
import { getOperations } from "@/features/admin-console/operations";
import { buildHref, oneOf, pageNumber, PAGE_SIZE } from "@/features/admin-console/query";
import { hoursSince } from "@/features/verification/claims";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Publishing queue | SportFo" };

const STATUSES = ["pending", "approved", "rejected", "removed"] as const;
const TYPES = ["opportunity", "job", "event", "service", "support_programme", "post", "feedback"];

export default async function ReviewQueuePage({ searchParams }: PageProps<"/admin/review">) {
  const [{ supabase, allowed }, params, { t, locale }] = await Promise.all([requireStaff("/admin/review", "moderator"), searchParams, getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const status = oneOf(params.status, STATUSES, "pending");
  const type = oneOf(params.type, TYPES, "");
  const page = pageNumber(params.page);
  let query = supabase.from("review_queue").select("*, organisations(name)", { count: "exact" }).eq("status", status);
  if (type) query = query.eq("entity_type", type);
  const pending = status === "pending";
  const [{ data, count, error }, operations] = await Promise.all([
    query.order(pending ? "created_at" : "decided_at", { ascending: pending, nullsFirst: false }).order("id").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    getOperations(supabase),
  ]);
  if (error) console.error("review queue failed:", error);
  const items = data ?? [];
  const cards = await getMemberCards(supabase, items.map((item) => item.submitted_by));
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.review.${key}`, vars);

  return (
    <>
      <PageHeader title={text("title")} description={text("description")} />
      <TabLinks
        label={text("tabs.label")}
        tabs={STATUSES.map((value) => ({
          href: buildHref("/admin/review", { status: value === "pending" ? undefined : value, type }), label: text(`tabs.${value}`), active: status === value,
          count: value === "pending" ? operations?.reviews?.pending : undefined,
        }))}
      />
      <FilterBar
        path="/admin/review" hidden={{ status: pending ? "" : status }} filtered={type !== ""}
        selects={[{ name: "type", label: text("type"), value: type, options: [{ value: "", label: t("adminModule.any") }, ...TYPES.map((value) => ({ value, label: text(`types.${value}`) }))] }]}
      />
      {error ? <LoadError message={t("adminModule.loadError")} /> : items.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title={text("empty")} description={pending ? text("emptyHint") : undefined} />
      ) : (
        <ul className="divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
          {items.map((item) => {
            const hours = hoursSince(item.created_at);
            const from = item.organisations?.name ?? cards.get(item.submitted_by ?? "")?.displayName;
            return (
              <li key={item.id} className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold break-words text-ink-900">{item.title}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-ink-500">
                    <span>{text(`types.${item.entity_type}`)}{from && <> · {text("by", { name: from })}</>} · {pending ? t("adminModule.waited", { duration: durationText(hours, t) }) : formatDate(item.decided_at, locale)}</span>
                    {pending && hours > (operations?.sla.review_days ?? 2) * 24 && <StatusPill status="overdue" tone="danger" label={t("adminModule.overdue")} />}
                  </p>
                  {item.reason && <p className="mt-2 max-w-prose text-sm break-words text-ink-700">{item.reason}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap items-start gap-2">
                  {item.href && <Link href={item.href} target="_blank" className={buttonClass("quiet")}>{text("open")}<span className="sr-only">: {item.title} ({t("verificationModule.evidence.opensNew")})</span></Link>}
                  <ReviewDecision id={item.id} status={item.status} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} path="/admin/review" params={{ status: pending ? undefined : status, type }} />
    </>
  );
}
