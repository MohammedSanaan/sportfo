import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { PaymentPanel } from "@/components/workspace/PaymentPanel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { AskOrganiserButton } from "@/features/events/components/AskOrganiserButton";
import { WithdrawButton } from "@/features/events/components/WithdrawButton";
import { formatWhen } from "@/features/events/dates";
import { isUuid, placeLabel, resultText } from "@/features/events/labels";
import { getMyPeople } from "@/features/events/queries";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: t("eventsModule.confirmation.metaTitle") };
}

export default async function RegistrationPage({ params }: PageProps<"/workspace/events/[registrationId]">) {
  const { registrationId } = await params;
  const { user, supabase } = await requireUser(`/workspace/events/${registrationId}`);
  if (!isUuid(registrationId)) notFound();
  const [{ t, locale }, people] = await Promise.all([getServerTranslations(), getMyPeople(user.id)]);
  const { data: registration, error } = await supabase
    .from("event_registrations")
    .select("*, event_categories(name), events(*), event_results(outcome, placement, mark, note)")
    .eq("id", registrationId)
    .in("user_id", people.map((person) => person.id))
    .maybeSingle();
  if (error) throw new Error(`Loading registration failed: ${error.message}`);
  if (!registration?.events) notFound();
  const event = registration.events;
  const person = people.find((item) => item.id === registration.user_id) ?? people[0];
  const isActive = ["pending", "confirmed", "waitlisted"].includes(registration.status);
  const isConfirmed = registration.status === "confirmed";
  const [joining, announcements, entry] = await Promise.all([
    isConfirmed ? supabase.rpc("get_event_joining_details", { p_event: event.id }) : null,
    supabase.from("event_announcements").select("id, title, body, created_at").eq("event_id", event.id)
      .or(`category_id.is.null,category_id.eq.${registration.category_id}`).order("created_at", { ascending: false }).limit(20),
    supabase.from("calendar_entries").select("id").eq("user_id", registration.user_id).eq("source_type", "event").eq("source_id", registration.id).maybeSingle(),
  ]);
  const category = registration.event_categories?.name ?? "";
  const amount = formatInr(registration.fee_inr);
  const result = registration.event_results;
  const details = [
    [t("eventsModule.confirmation.participant"), person.name],
    [t("eventsModule.confirmation.category"), category],
    [t("eventsModule.confirmation.when"), formatWhen(event.starts_at, event.ends_at, locale)],
    [t("eventsModule.confirmation.where"), placeLabel(t, event)],
    [t("eventsModule.confirmation.registered"), formatDateTime(registration.created_at, locale)],
    ...(registration.checked_in_at ? [[t("eventsModule.confirmation.checkedIn"), formatDateTime(registration.checked_in_at, locale)]] : []),
  ];

  return (
    <>
      <PageHeader
        title={t(`eventsModule.confirmation.${person.isChild ? "childStatus" : "status"}.${registration.status}`, { name: person.name })}
        description={t(`eventsModule.confirmation.help.${registration.status}`)}
        back={{ href: "/workspace/events", label: t("eventsModule.confirmation.back") }}
      />
      {["rejected", "removed"].includes(event.status) && isActive && (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">{t("eventsModule.detail.onHold")}</p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-tight text-pretty">{event.title}</h2>
                <p className="mt-3 text-sm text-ink-500">{t("eventsModule.confirmation.reference")}</p>
                <p className="mt-0.5 font-mono text-2xl font-semibold tracking-wide text-ink-900">{registration.reference}</p>
              </div>
              <StatusPill status={registration.status} label={t(`workspace.status.${registration.status}`)} />
            </div>
            <dl className="mt-6 grid gap-x-8 gap-y-4 border-t border-border-default pt-5 text-sm sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-ink-500">{label}</dt>
                  <dd className="mt-0.5 font-medium break-words text-ink-900">{value}</dd>
                </div>
              ))}
            </dl>
            {registration.status === "cancelled" && event.cancel_reason && <p className="mt-5 text-sm text-ink-700">{event.cancel_reason}</p>}
            {registration.decision_note && (
              <div className="mt-5 text-sm">
                <p className="text-ink-500">{t("eventsModule.confirmation.organiserNote")}</p>
                <p className="mt-0.5 break-words text-ink-800">{registration.decision_note}</p>
              </div>
            )}
          </Panel>
          {result && (
            <Panel title={t(person.isChild ? "eventsModule.confirmation.childResult" : "eventsModule.confirmation.result")}
              action={<Link href={`/events/${event.slug}#results`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">{t("eventsModule.detail.results")}</Link>}>
              <p className="text-xl font-semibold text-ink-900">{resultText(t, result)}</p>
              {result.note && <p className="mt-1 text-sm text-ink-600">{result.note}</p>}
            </Panel>
          )}
          {joining?.data && (
            <Panel title={t("eventsModule.confirmation.joining")}>
              <p className="text-sm leading-relaxed break-words whitespace-pre-line text-ink-800">{joining.data}</p>
            </Panel>
          )}
          {(announcements.data ?? []).length > 0 && (
            <Panel title={t("eventsModule.confirmation.announcements")}>
              <ul className="-my-4 divide-y divide-border-default">
                {announcements.data?.map((item) => (
                  <li key={item.id} className="py-4">
                    <p className="font-medium text-ink-900">{item.title}</p>
                    <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{item.body}</p>
                    <p className="mt-1.5 text-xs text-ink-500">{formatDateTime(item.created_at, locale)}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <div className="flex flex-col gap-4">
          {isConfirmed && registration.payment_status === "pending" && (
            <PaymentPanel amount={registration.fee_inr} label={t("eventsModule.confirmation.paymentLabel", { category })} reference={registration.reference} />
          )}
          {registration.payment_status !== "not_required" && !(isConfirmed && registration.payment_status === "pending") && (
            <p className="rounded-2xl border border-border-default bg-surface p-5 text-sm leading-relaxed text-ink-700">
              {registration.payment_status === "pending" ? t("eventsModule.confirmation.payLater", { amount })
                : registration.payment_status === "paid" ? t("eventsModule.confirmation.paid", { amount, date: formatDate(registration.payment_recorded_at, locale) })
                : t(registration.payment_status === "refunded" ? "eventsModule.confirmation.refunded" : "eventsModule.confirmation.refundDue", { amount })}
            </p>
          )}
          <Link href={`/events/${event.slug}`} className={buttonClass("secondary")}>{t("eventsModule.confirmation.viewEvent")}</Link>
          {entry.data && (
            <a href={`/workspace/calendar/export?entry=${entry.data.id}`} download className={buttonClass("secondary")}>{t("eventsModule.confirmation.addToCalendar")}</a>
          )}
          <AskOrganiserButton eventId={event.id} />
          {isActive && new Date(event.starts_at) > new Date() && <WithdrawButton registrationId={registration.id} />}
        </div>
      </div>
    </>
  );
}
