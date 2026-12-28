import type { Metadata } from "next";
import Link from "next/link";
import { LanguageSelector } from "@/components/layout/LanguageSelector";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { ActionButton } from "@/features/member-profile/components/ActionButton";
import { AccountRequestDialog, ContextForm, DeleteAccountDialog } from "@/features/member-profile/components/SettingsForms";
import { cancelAccountRequestAction, hideEverythingAction, signOutAction } from "@/features/member-profile/settings-actions";
import { describeDevice, shareState } from "@/features/member-profile/vault-file";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { getRegistrationCategoryByType } from "@/lib/registration/categories";

export const metadata: Metadata = { title: "Settings | SportFo" };

export default async function SettingsPage() {
  const { user, access, supabase } = await requireUser("/workspace/settings");
  const { t, locale } = await getServerTranslations();
  const s = (key: string, vars?: Record<string, string>) => t(`profileModule.settings.${key}`, vars);
  const [context, athlete, records, needs, shares, sessions, requests] = await Promise.all([
    supabase.rpc("get_default_context"),
    supabase.from("athlete_profiles").select("is_public").eq("user_id", user.id).maybeSingle(),
    supabase.from("sporting_records").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("visibility", "profile"),
    supabase.from("support_needs").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("visibility", "sponsors").eq("status", "open"),
    supabase.from("document_shares").select("revoked_at, expires_at, member_documents!inner(user_id)").eq("member_documents.user_id", user.id).is("revoked_at", null),
    supabase.rpc("get_my_sessions"),
    supabase.from("account_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
  ]);
  for (const result of [context, athlete, records, needs, shares, sessions, requests]) if (result.error) console.error("settings failed:", result.error);

  const contexts = [
    { value: "home", label: s("contextHome"), hint: s("contextHomeHint") },
    ...access.registrations.flatMap((type) => {
      const category = getRegistrationCategoryByType(type);
      return category ? [{ value: `role:${type}`, label: t(`home.community.roles.${category.roleKey}.title`), hint: s("contextRole") }] : [];
    }),
    ...access.organisations.map((org) => ({ value: `org:${org.id}`, label: org.name, hint: s(`orgRoles.${org.role}`) })),
    ...(access.children > 0 ? [{ value: "guardian", label: s("contextGuardian"), hint: s("contextGuardianHint") }] : []),
  ];
  const openShares = (shares.data ?? []).filter((share) => shareState(share) === "active").length;
  const visibility = [
    ...(athlete.data ? [{ label: s("publicProfile"), value: t(`profileModule.visibility.${athlete.data.is_public ? "on" : "off"}`), isOn: athlete.data.is_public, href: "/workspace/profile" }] : []),
    { label: s("journeyEntries"), value: String(records.count || s("none")), isOn: Boolean(records.count), href: "/workspace/journey" },
    { label: s("needsVisible"), value: String(needs.count || s("none")), isOn: Boolean(needs.count), href: "/workspace/goals?tab=needs" },
    { label: s("documentsShared"), value: String(openShares || s("none")), isOn: openShares > 0, href: "/workspace/vault" },
  ];
  const openRequests = (requests.data ?? []).filter((request) => ["open", "in_progress"].includes(request.status));
  const deletion = openRequests.find((request) => request.kind === "deletion");
  const row = "flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3.5 first:pt-0 last:pb-0";

  return (
    <div className="flex max-w-3xl flex-col gap-7">
      <PageHeader title={s("title")} description={s("description")} />

      <Panel title={s("contextTitle")} description={s("contextDescription")}>
        <ContextForm contexts={contexts} current={context.data ?? "home"} />
      </Panel>

      <Panel title={s("privacyTitle")} description={s("privacyDescription")}>
        <ul className="divide-y divide-border-default">
          {visibility.map((item) => (
            <li key={item.label} className={row}>
              <span className="min-w-0 text-ink-800">{item.label}</span>
              <span className="flex items-center gap-2">
                <span className="font-medium text-ink-900 tabular-nums">{item.value}</span>
                <Link href={item.href} aria-label={`${s("manage")}: ${item.label}`} className={buttonClass("quiet", "-mr-3 px-3")}>{s("manage")}</Link>
              </span>
            </li>
          ))}
        </ul>
        {visibility.some((item) => item.isOn) && (
          <div className="mt-5 flex flex-col items-start gap-3 border-t border-border-default pt-5">
            <p className="text-sm leading-relaxed text-ink-600">{s("hideAllDescription")}</p>
            <ActionButton action={hideEverythingAction} confirm={s("hideAllConfirm")}>{s("hideAll")}</ActionButton>
          </div>
        )}
      </Panel>

      <Panel title={s("preferencesTitle")}>
        <ul className="divide-y divide-border-default">
          <li className={row}>
            <div><p className="font-medium text-ink-800">{s("language")}</p><p className="text-sm text-ink-500">{s("languageHint")}</p></div>
            <LanguageSelector />
          </li>
          <li className={row}>
            <div><p className="font-medium text-ink-800">{s("notifications")}</p><p className="text-sm text-ink-500">{s("notificationsHint")}</p></div>
            <Link href="/workspace/notifications/preferences" className={buttonClass("secondary")}>{s("notificationsLink")}</Link>
          </li>
        </ul>
      </Panel>

      <Panel title={s("sessionsTitle")} description={s("sessionsDescription")}>
        <ul className="divide-y divide-border-default">
          {(sessions.data ?? []).map((session) => {
            const device = describeDevice(session.user_agent);
            return (
              <li key={session.id} className={row}>
                <div>
                  <p className="font-medium text-ink-800">{device ? s("device", device) : s("unknownDevice")}</p>
                  <p className="text-sm text-ink-500">{s("lastActive", { date: formatDateTime(session.last_active_at, locale) })}</p>
                </div>
                {session.is_current && <StatusPill status="active" label={s("thisDevice")} />}
              </li>
            );
          })}
        </ul>
        {sessions.error && <p className="text-sm text-ink-600">{t("profileModule.loadError")}</p>}
        <div className="mt-5 flex flex-wrap gap-2.5">
          {(sessions.data?.length ?? 0) > 1 && <ActionButton action={signOutAction} fields={{ scope: "others" }}>{s("signOutOthers")}</ActionButton>}
          <ActionButton action={signOutAction} fields={{ scope: "all" }} variant="danger" confirm={s("signOutAllConfirm")}>{s("signOutAll")}</ActionButton>
        </div>
        <p className="mt-3 text-sm text-ink-500">{s("signOutNote")}</p>
      </Panel>

      <Panel title={s("dataTitle")} description={s("dataDescription")}>
        <div className="flex flex-wrap gap-2.5">
          <a href="/workspace/settings/export" download className={buttonClass("secondary")}>{s("downloadData")}</a>
          <AccountRequestDialog openKinds={openRequests.map((request) => request.kind)} />
        </div>
        <p className="mt-3 text-sm text-ink-500">{s("downloadHint")}</p>
        {requests.data && requests.data.length > 0 && (
          <div className="mt-6 border-t border-border-default pt-5">
            <h3 className="font-semibold text-ink-900">{s("requestsTitle")}</h3>
            <ul className="mt-3 divide-y divide-border-default">
              {requests.data.map((request) => (
                <li key={request.id} className="flex flex-col gap-2 py-4 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-ink-800">{s(`kinds.${request.kind}`)}</p>
                      <p className="text-sm text-ink-500">{s("requestSentOn", { date: formatDate(request.created_at, locale) })}</p>
                    </div>
                    <StatusPill status={request.status} tone={request.status === "cancelled" ? "neutral" : request.status === "declined" ? "danger" : undefined} label={s(`status.${request.status}`)} />
                  </div>
                  {request.details && <p className="text-sm break-words whitespace-pre-line text-ink-600">{request.details}</p>}
                  {request.resolution && <p className="rounded-xl bg-surface-muted px-4 py-3 text-sm break-words whitespace-pre-line text-ink-800">{request.resolution}</p>}
                  {request.status === "open" && <ActionButton action={cancelAccountRequestAction} fields={{ id: request.id }} variant="quiet" className="-ml-5">{s("cancelRequest")}</ActionButton>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>

      <Panel title={s("deleteTitle")} description={deletion ? s("deleteRequested") : s("deleteDescription")}>
        {!deletion && <DeleteAccountDialog />}
      </Panel>
    </div>
  );
}
