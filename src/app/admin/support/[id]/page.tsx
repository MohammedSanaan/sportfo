import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TimerOff } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { Facts, LoadError } from "@/features/admin-console/components/Facts";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { SessionTimer } from "@/features/admin-console/components/SessionTimer";
import { EndSessionForm } from "@/features/admin-console/components/SupportForms";
import { labelOr } from "@/features/admin-console/format";
import { requireStaff } from "@/features/admin-console/guard";
import { isUuid } from "@/features/admin-console/query";
import { registrationLabel } from "@/features/admin-console/registration-label";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Support access | SportFo" };

interface Details {
  sportfo_id: string; name: string | null; email: string | null; phone: string | null; is_minor: boolean; member_since: string; last_sign_in_at: string | null;
  email_confirmed: boolean; phone_confirmed: boolean; suspended_until: string | null;
  registrations: Array<{ type: string; status: string }>; organisations: Array<{ name: string; role: string; status: string }>;
  verifications: Array<{ title: string; status: string; created_at: string }>; guardian_links: Array<{ as: "guardian" | "child"; status: string }>;
}

export default async function SupportSessionPage({ params }: PageProps<"/admin/support/[id]">) {
  const { id } = await params;
  const [{ user, supabase, allowed }, { t, locale }] = await Promise.all([requireStaff(`/admin/support/${id}`, "support"), getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  if (!isUuid(id)) notFound();
  const { data: session, error } = await supabase.from("support_sessions").select("id, reason, expires_at").eq("id", id).eq("agent_id", user.id).maybeSingle();
  if (error) throw error;
  if (!session) notFound();
  const { data, error: detailsError } = await supabase.rpc("support_session_details", { p_session_id: id });
  if (detailsError) console.error("support_session_details failed:", detailsError);
  const details = data as unknown as Details | null;
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.support.session.${key}`, vars);
  const back = { href: "/admin/support", label: text("back") };
  const status = (value: string) => <StatusPill status={value} label={labelOr(t, `workspace.status.${value}`, value)} />;
  const list = (rows: Array<{ label: string; status: string }>) =>
    rows.length === 0 ? <p className="text-sm text-ink-600">{text("empty")}</p> : (
      <ul className="divide-y divide-border-default">
        {rows.map((row, index) => <li key={index} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm font-medium text-ink-900 first:pt-0 last:pb-0"><span className="min-w-0 break-words">{row.label}</span>{status(row.status)}</li>)}
      </ul>
    );

  if (detailsError) return <><PageHeader title={text("title")} back={back} /><LoadError message={t("adminModule.loadError")} /></>;
  if (!details) {
    return (
      <>
        <PageHeader title={text("title")} back={back} />
        <EmptyState icon={TimerOff} title={text("over")} description={text("overDescription")} action={<Link href="/admin/support" className={buttonClass()}>{text("back")}</Link>} />
      </>
    );
  }
  const confirmed = (value: string | null, isConfirmed: boolean) => value && `${value} (${text(isConfirmed ? "emailConfirmed" : "emailUnconfirmed")})`;
  return (
    <>
      <SessionTimer expiresAt={session.expires_at} />
      <PageHeader title={details.name ?? details.sportfo_id} description={text("ends", { time: formatDateTime(session.expires_at, locale) })} back={back} actions={<EndSessionForm id={id} />} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title={text("contact")}>
          <Facts
            items={[
              [t("adminModule.support.find"), details.sportfo_id], [t("adminModule.support.email"), confirmed(details.email, details.email_confirmed)], [t("adminModule.support.phone"), confirmed(details.phone, details.phone_confirmed)],
              [t("adminModule.support.since"), formatDate(details.member_since, locale)], [text("lastSignIn"), details.last_sign_in_at ? formatDateTime(details.last_sign_in_at, locale) : text("never")],
              [t("workspace.status.suspended"), details.suspended_until && formatDate(details.suspended_until, locale)], [text("reason"), session.reason],
            ]}
          />
          {details.is_minor && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">{t("adminModule.support.under18")}</p>}
        </Panel>
        <Panel title={text("registrations")}>{list(details.registrations.map((row) => ({ label: registrationLabel(row.type, t), status: row.status })))}</Panel>
        <Panel title={text("organisations")}>{list(details.organisations.map((row) => ({ label: `${row.name}, ${labelOr(t, "", row.role).toLowerCase()}`, status: row.status })))}</Panel>
        <Panel title={text("verification")}>{list(details.verifications.map((row) => ({ label: row.title, status: row.status })))}</Panel>
        <Panel title={text("guardians")}>{list(details.guardian_links.map((row) => ({ label: text(row.as === "guardian" ? "asGuardian" : "asChild"), status: row.status })))}</Panel>
      </div>
      <p className="text-sm text-ink-500">{text("notShown")}</p>
    </>
  );
}
