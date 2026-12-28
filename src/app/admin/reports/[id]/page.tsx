import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { AssignmentForm } from "@/features/admin-console/components/AssignmentForm";
import { Facts, LoadError } from "@/features/admin-console/components/Facts";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { ConversationLockDialog, MemberSuspensionDialog, OrganisationStatusDialog, ResolveReportForm, TriageButton } from "@/features/admin-console/components/ReportForms";
import { requireStaff } from "@/features/admin-console/guard";
import { isUuid } from "@/features/admin-console/query";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Report | SportFo" };

const LISTED = ["opportunity", "job", "event", "service", "support_programme", "post", "feedback"];

interface Context {
  item: { title: string; href: string | null; status: string } | null;
  organisation: { id: string; name: string; slug: string; status: string } | null;
  member: { id: string; name: string | null; sportfo_id: string; is_minor: boolean; is_staff: boolean; suspended_until: string | null } | null;
  other_reports: number;
}

export default async function ReportPage({ params, searchParams }: PageProps<"/admin/reports/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [{ user, access, supabase, allowed }, { t, locale }] = await Promise.all([requireStaff(`/admin/reports/${id}`, "moderator"), getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  if (!isUuid(id)) notFound();
  const { data: report, error } = await supabase.from("content_reports").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!report) notFound();
  const isChat = report.entity_type === "message" || report.entity_type === "conversation";
  const showMessages = isChat && query.messages === "1";
  const [contextResult, messagesResult] = await Promise.all([
    supabase.rpc("report_context", { p_report_id: id }),
    // Every read of private messages is audited, so it needs a deliberate click.
    showMessages ? supabase.rpc("get_reported_messages", { p_report_id: id }) : null,
  ]);
  if (contextResult.error) console.error("report_context failed:", contextResult.error);
  if (messagesResult?.error) console.error("get_reported_messages failed:", messagesResult.error);
  const context = contextResult.data as unknown as Context | null;
  const messages = messagesResult?.data ?? [];
  const cards = await getMemberCards(supabase, [report.reporter_id, report.assigned_to, ...messages.map((message) => message.sender_id)]);
  const nameOf = (userId: string | null) => (userId && cards.get(userId)?.displayName) || t("adminModule.someone");
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.reports.${key}`, vars);
  const isOpen = report.status === "open" || report.status === "investigating";
  const itemHref = report.entity_type === "post" ? `/workspace/network/posts/${report.entity_id}` : (context?.item?.href ?? null);
  const member = context?.member;
  const organisation = context?.organisation;

  return (
    <>
      <PageHeader title={t(`workspace.report.categories.${report.category}`)} back={{ href: "/admin/reports", label: text("detail.back") }} />
      <div className="-mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-500">
        <StatusPill status={report.status} label={t(`workspace.status.${report.status}`)} />
        {report.priority === "urgent" && isOpen && <StatusPill status="urgent" tone="danger" label={text("urgent")} />}
        <span>{text(`about.${report.entity_type}`)}</span>
        <span>{formatDateTime(report.created_at, locale)}</span>
      </div>
      {report.is_safeguarding && isOpen && <p role="note" className="rounded-2xl bg-red-50 px-5 py-4 text-sm leading-relaxed font-medium text-red-800">{text("detail.emergency")}</p>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Panel title={text("detail.details")}>
            <p className="max-w-prose text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-800">{report.details ?? <span className="text-ink-500">{text("detail.noDetails")}</span>}</p>
            <div className="mt-5 border-t border-border-default pt-4">
              <Facts items={[[text("detail.reporter"), nameOf(report.reporter_id)], [text("detail.others"), context?.other_reports || null]]} />
            </div>
          </Panel>
          {contextResult.error ? <LoadError message={t("adminModule.loadError")} /> : (!isChat || context?.item || organisation || member) && (
            <Panel title={text("detail.subject")}>
              <Facts
                items={[
                  [text("detail.item"), context?.item?.title],
                  [text("detail.itemStatus"), context?.item && <StatusPill status={context.item.status} label={t(`workspace.status.${context.item.status}`)} />],
                  [text("detail.organisation"), organisation && <span className="flex flex-wrap items-center gap-2">{organisation.name}<StatusPill status={organisation.status} label={t(`workspace.status.${organisation.status}`)} /></span>],
                  [text("detail.member"), member && `${member.name ?? t("adminModule.someone")}, ${member.sportfo_id}${member.is_minor ? ` (${text("detail.junior")})` : ""}`],
                  [t("workspace.status.suspended"), member?.suspended_until && text("detail.suspendedUntil", { date: formatDate(member.suspended_until, locale) })],
                ]}
              />
              {!context?.item && !organisation && !member && !isChat && report.entity_type !== "post" && <p className="text-sm text-ink-600">{text("detail.missing")}</p>}
              <div className="mt-5 flex flex-wrap gap-2.5 empty:hidden">
                {itemHref && <Link href={itemHref} target="_blank" className={buttonClass("secondary")}>{text("detail.openItem")}</Link>}
                {organisation && organisation.status !== "archived" && <OrganisationStatusDialog id={organisation.id} status={organisation.status} />}
                {member && member.id !== user.id && (!member.is_staff || access.is_admin) && <MemberSuspensionDialog id={member.id} suspended={member.suspended_until !== null} />}
              </div>
            </Panel>
          )}
          {isChat && (
            <Panel title={text("messages.title")} description={text("messages.note")}>
              {!showMessages ? <Link href={`/admin/reports/${id}?messages=1`} prefetch={false} scroll={false} className={buttonClass("secondary")}>{text("messages.view")}</Link>
                : messagesResult?.error ? <LoadError message={t("adminModule.loadError")} />
                : messages.length === 0 ? <p className="text-sm text-ink-600">{text("messages.none")}</p> : (
                  <>
                    <ol className="divide-y divide-border-default">
                      {messages.map((message) => (
                        <li key={message.message_id} className={message.is_reported ? "-mx-3 rounded-xl bg-red-50 px-3 py-3" : "py-3"}>
                          <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-ink-900">
                            {nameOf(message.sender_id)}<span className="text-xs font-normal text-ink-500">{formatDateTime(message.created_at, locale)}</span>
                            {message.is_reported && <span className="text-xs font-semibold text-red-700">{text("messages.reported")}</span>}
                            {message.deleted_at && <span className="text-xs font-normal text-ink-500">{text("messages.deleted")}</span>}
                          </p>
                          <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{message.body}</p>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-5"><ConversationLockDialog id={messages[0].conversation_id} locked={messages[0].is_locked} /></div>
                  </>
                )}
            </Panel>
          )}
        </div>
        <Panel title={isOpen ? text("detail.handle") : text("detail.resolution")}>
          {isOpen ? (
            <div className="flex flex-col gap-5">
              <AssignmentForm kind="report" id={id} isMine={report.assigned_to === user.id} assignee={report.assigned_to ? nameOf(report.assigned_to) : null} />
              {report.status === "open" && <TriageButton id={id} action="investigate" />}
              <div className="border-t border-border-default pt-5">
                <ResolveReportForm id={id} canTakeDown={LISTED.includes(report.entity_type) && context?.item?.status !== "removed"} organisation={organisation?.status === "active" ? organisation.name : null} />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <p className="text-sm leading-relaxed break-words whitespace-pre-line text-ink-800">{report.resolution}</p>
              <p className="text-sm text-ink-500">{text("detail.resolvedOn", { date: formatDateTime(report.resolved_at, locale) })} · {nameOf(report.assigned_to)}</p>
              <TriageButton id={id} action="reopen" />
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
