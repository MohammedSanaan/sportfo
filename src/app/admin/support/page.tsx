import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { Facts, LoadError } from "@/features/admin-console/components/Facts";
import { FilterBar, FilterInput } from "@/features/admin-console/components/FilterBar";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { AccountRequestDialog, StartSessionDialog } from "@/features/admin-console/components/SupportForms";
import { requireStaff } from "@/features/admin-console/guard";
import { getOperations } from "@/features/admin-console/operations";
import { param } from "@/features/admin-console/query";
import { registrationLabel } from "@/features/admin-console/registration-label";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Support | SportFo" };

interface MaskedMember {
  user_id: string; sportfo_id: string; name: string | null; email: string | null; phone: string | null; is_minor: boolean; member_since: string; suspended_until: string | null; registrations: string[];
}

export default async function SupportPage({ searchParams }: PageProps<"/admin/support">) {
  const [{ user, supabase, allowed }, params, { t, locale }] = await Promise.all([requireStaff("/admin/support", "support"), searchParams, getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const lookup = param(params.member).slice(0, 20);
  const [found, sessions, requests, operations] = await Promise.all([
    lookup ? supabase.rpc("support_find_member", { p_sportfo_id: lookup }) : null,
    supabase.from("support_sessions").select("id, member_id, reason, expires_at").eq("agent_id", user.id).is("ended_at", null).gt("expires_at", new Date().toISOString()).order("expires_at"),
    supabase.from("account_requests").select("id, user_id, kind, status, details, created_at").in("status", ["open", "in_progress"]).order("created_at").limit(50),
    getOperations(supabase),
  ]);
  if (found?.error) console.error("support_find_member failed:", found.error);
  if (sessions.error) console.error("support_sessions failed:", sessions.error);
  if (requests.error) console.error("account_requests failed:", requests.error);
  const member = found?.data as unknown as MaskedMember | null;
  const open = sessions.data ?? [];
  const accountRequests = requests.data ?? [];
  // Only the SportFo ID is shown here; names stay masked until access is opened.
  const cards = await getMemberCards(supabase, [...open.map((session) => session.member_id), ...accountRequests.map((request) => request.user_id)]);
  const idOf = (userId: string | null) => (userId && cards.get(userId)?.sportfoId) || t("adminModule.someone");
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.support.${key}`, vars);
  const none = <span className="font-normal text-ink-500">{text("none")}</span>;

  return (
    <>
      <PageHeader title={text("title")} description={text("description")} />
      <Panel title={text("findTitle")}>
        <FilterBar path="/admin/support" filtered={lookup !== ""} submitLabel={text("findAction")}><FilterInput name="member" label={text("find")} value={lookup} placeholder={text("findHint")} className="sm:w-72" /></FilterBar>
        {found?.error ? <div className="mt-5"><LoadError message={found.error.code === "P0001" ? found.error.message : t("adminModule.loadError")} /></div> : found && !member ? (
          <p role="status" className="mt-5 text-sm text-ink-600">{text("notFound")}</p>
        ) : member && (
          <div className="mt-6 border-t border-border-default pt-5">
            <Facts
              items={[
                [text("find"), member.sportfo_id], [text("name"), member.name ?? none], [text("email"), member.email ?? none], [text("phone"), member.phone ?? none],
                [text("registered"), member.registrations.map((type) => registrationLabel(type, t)).join(", ") || none], [text("since"), formatDate(member.member_since, locale)],
              ]}
            />
            {(member.is_minor || member.suspended_until) && (
              <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                {[member.is_minor && text("under18"), member.suspended_until && text("suspended", { date: formatDate(member.suspended_until, locale) })].filter(Boolean).join(". ")}
              </p>
            )}
            {member.user_id !== user.id && <div className="mt-5"><StartSessionDialog memberId={member.user_id} maxMinutes={operations?.sla.support_minutes ?? 60} /></div>}
          </div>
        )}
      </Panel>
      <Panel title={text("active")}>
        {sessions.error ? <LoadError message={t("adminModule.loadError")} /> : open.length === 0 ? <p className="text-sm text-ink-600">{text("activeEmpty")}</p> : (
          <ul className="divide-y divide-border-default">
            {open.map((session) => (
              <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">{idOf(session.member_id)}</p>
                  <p className="mt-0.5 text-sm break-words text-ink-500">{text("endsAt", { time: formatDateTime(session.expires_at, locale) })} · {session.reason}</p>
                </div>
                <Link href={`/admin/support/${session.id}`} prefetch={false} className={buttonClass("secondary")}>{text("view")}</Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {!requests.error && (
        <Panel title={text("requests.title")}>
          {accountRequests.length === 0 ? <p className="text-sm text-ink-600">{text("requests.empty")}</p> : (
            <ul className="divide-y divide-border-default">
              {accountRequests.map((request) => (
                <li key={request.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-900">{text(`requests.kinds.${request.kind}`)}<StatusPill status={request.status} label={t(`workspace.status.${request.status}`)} /></p>
                    <p className="mt-1 text-sm text-ink-500">{idOf(request.user_id)} · {formatDate(request.created_at, locale)}</p>
                    {request.details && <p className="mt-1.5 max-w-prose text-sm break-words whitespace-pre-line text-ink-700">{request.details}</p>}
                  </div>
                  {request.user_id === user.id ? <p className="shrink-0 text-sm text-ink-500">{text("requests.mine")}</p> : <AccountRequestDialog key={request.status} id={request.id} status={request.status} />}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </>
  );
}
