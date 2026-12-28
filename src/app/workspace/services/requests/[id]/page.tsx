import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { PaymentPanel } from "@/components/workspace/PaymentPanel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { FeedbackForm, MessageForm, ReasonStep, ResolveForm, StepButton, TermsDecision, TermsForm, type TermsDraft } from "@/features/services/components/RequestActions";
import { TermsCard } from "@/features/services/components/TermsCard";
import { requestStatus } from "@/features/services/labels";
import { isUuid, shortReference } from "@/features/services/options";
import { requestPermissions, type RequestSide } from "@/features/services/request-state";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Service request | SportFo" };

export default async function ServiceRequestPage({ params }: PageProps<"/workspace/services/requests/[id]">) {
  const { id } = await params;
  const { user, supabase } = await requireUser(`/workspace/services/requests/${id}`);
  if (!isUuid(id)) notFound();
  const { data: request, error } = await supabase.from("service_requests").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Loading request failed: ${error.message}`);
  if (!request) notFound();

  const [{ t, locale }, terms, events, listing, feedback, guardianOf, cards] = await Promise.all([
    getServerTranslations(),
    supabase.from("service_terms").select("*").eq("request_id", id).order("version", { ascending: false }),
    supabase.from("service_request_events").select("*").eq("request_id", id).order("id"),
    supabase.from("service_listings").select("*").eq("id", request.listing_id).maybeSingle(),
    supabase.rpc("service_feedback_state", { p_request: id }),
    supabase.from("guardian_links").select("id").eq("guardian_user_id", user.id).eq("child_user_id", request.client_id).eq("status", "verified").maybeSingle(),
    getMemberCards(supabase, [request.client_id, request.provider_id, request.contact_user_id]),
  ]);
  if (terms.error || events.error) throw new Error("Loading request details failed");

  const side: RequestSide = user.id === request.provider_id ? "provider" : user.id === request.client_id ? "client" : guardianOf.data ? "guardian" : "staff";
  const client = cards.get(request.client_id);
  const provider = cards.get(request.provider_id);
  const versions = terms.data;
  const latest = versions[0];
  const accepted = versions.find((version) => version.status === "accepted");
  const openTerms = latest?.status === "proposed" ? latest : undefined;
  const can = requestPermissions({
    status: request.status, startsAt: request.starts_at, completedAt: request.completed_at, hasOpenTerms: Boolean(openTerms),
    clientIsMinor: client?.isJunior ?? false, feedback: feedback.data,
  }, side);
  const isReschedule = Boolean(openTerms && accepted);
  const isOpen = ["new", "clarification", "pending"].includes(request.status);
  const status = requestStatus(t, request);
  const source = latest ?? null;
  const draft: TermsDraft = {
    startsAt: source?.starts_at ?? request.preferred_start,
    duration: source?.duration_minutes ?? listing.data?.duration_minutes ?? 60,
    fee: source?.fee_inr ?? listing.data?.price_inr ?? 0,
    mode: source?.mode ?? (listing.data?.mode === "online" ? "online" : "in_person"),
    venue: source?.venue ?? "",
    scope: source?.scope ?? listing.data?.scope ?? "",
    cancellation: source?.cancellation_terms ?? listing.data?.cancellation_terms ?? "",
    refund: source?.refund_terms ?? listing.data?.refund_terms ?? "",
  };
  const contactId = side === "provider" ? request.contact_user_id : request.contact_user_id === user.id ? request.provider_id : null;
  const canMessage = contactId !== null && ["confirmed", "in_progress", "completed"].includes(request.status);
  const nextStep = `servicesModule.request.next.${request.status}.${side === "guardian" ? "client" : side}`;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={request.listing_title}
        back={side === "staff" ? undefined : { href: side === "provider" ? "/workspace/services?tab=inbox" : "/workspace/services?tab=sent", label: t(side === "provider" ? "servicesModule.workspace.inbox" : "servicesModule.workspace.sent") }}
        actions={<StatusPill status={status.status} label={status.label} />}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <p className="text-[15px] leading-relaxed text-ink-700">
            {can.waitsForGuardian ? t("servicesModule.request.next.guardian") : t(nextStep)}
          </p>

          {openTerms && (can.decide || side === "provider" || can.waitsForGuardian || side === "guardian") && (
            <Panel
              title={t(isReschedule ? "servicesModule.terms.newTitle" : "servicesModule.terms.title")}
              description={t(isReschedule ? "servicesModule.terms.newHelp" : "servicesModule.terms.notBooked")}
            >
              <TermsCard terms={openTerms} previous={versions[1]} />
              {can.decide && <div className="mt-6 border-t border-border-default pt-5"><TermsDecision id={id} version={openTerms.version} isReschedule={isReschedule} /></div>}
            </Panel>
          )}
          {accepted && (
            <Panel title={t("servicesModule.terms.agreed")} description={accepted.decided_at ? t("servicesModule.terms.agreedOn", { date: formatDateTime(accepted.decided_at, locale) }) : undefined}>
              <TermsCard terms={accepted} />
            </Panel>
          )}

          {can.feedback && (
            <Panel title={t("servicesModule.feedback.title")} description={t(feedback.data === "rejected" ? "servicesModule.feedback.rejected" : "servicesModule.feedback.titleHelp")}>
              <FeedbackForm id={id} />
            </Panel>
          )}
          {can.resolve && <Panel title={t("servicesModule.dispute.title")} description={t("servicesModule.dispute.help")}><ResolveForm id={id} /></Panel>}

          <Panel title={t("servicesModule.timeline.title")}>
            <ol className="flex flex-col">
              {events.data.map((event, index) => (
                <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
                  {index < events.data.length - 1 && <span aria-hidden className="absolute top-5 bottom-0 left-[5px] w-px bg-border-default" />}
                  <span aria-hidden className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 ${index === events.data.length - 1 ? "border-brand-600 bg-brand-600" : "border-border-strong bg-surface"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-900">
                      {t(`servicesModule.timeline.${event.kind}`, { who: event.actor_side === side ? t("servicesModule.sides.you") : t(`servicesModule.sides.${event.actor_side}`), version: event.terms_version ?? "" })}
                    </p>
                    {event.note && <p className="mt-1.5 rounded-xl bg-surface-muted px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{event.note}</p>}
                    <time dateTime={event.created_at} className="mt-1 block text-xs text-ink-500">{formatDateTime(event.created_at, locale)}</time>
                  </div>
                </li>
              ))}
            </ol>
            {can.message && <div className="mt-6 border-t border-border-default pt-5"><MessageForm id={id} /></div>}
          </Panel>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          <section className="rounded-2xl border border-border-default bg-surface p-5">
            <dl className="flex flex-col gap-4 text-sm">
              {side !== "provider" && <Detail label={t("servicesModule.sides.provider")} value={provider?.displayName ?? ""} />}
              {side !== "client" && <Detail label={t("servicesModule.request.forLabel")} value={client?.displayName ?? ""} note={side === "provider" && client?.isJunior ? t("servicesModule.request.juniorNote") : undefined} />}
              {request.sport && <Detail label={t("servicesModule.request.sport")} value={request.sport} />}
              {request.starts_at && request.status !== "closed"
                ? <Detail label={t("servicesModule.terms.when")} value={formatDateTime(request.starts_at, locale)} />
                : request.preferred_start && <Detail label={t("servicesModule.request.asked")} value={formatDateTime(request.preferred_start, locale)} />}
              <Detail label={t("servicesModule.request.reference")} value={shortReference("SV", id)} />
            </dl>
            <div className="mt-5 flex flex-col gap-2.5 border-t border-border-default pt-5 empty:hidden [&_button]:w-full">
              {can.start && <StepButton id={id} step="start" />}
              {can.complete && <StepButton id={id} step="complete" />}
              {can.propose && <TermsForm id={id} draft={draft} variant={isOpen && !openTerms ? "primary" : "secondary"} trigger={t(accepted ? "servicesModule.terms.reschedule" : openTerms ? "servicesModule.terms.revise" : "servicesModule.terms.propose")} />}
              {canMessage && (
                <Link href={`/workspace/messages/new?to=${contactId}&type=service&id=${id}`} className={buttonClass("secondary")}>
                  <MessageSquare aria-hidden className="h-4 w-4" />{t(side === "provider" ? (client?.isJunior ? "servicesModule.request.messageGuardian" : "servicesModule.request.messageClient") : "servicesModule.request.messageProvider")}
                </Link>
              )}
              {can.close && <ReasonStep id={id} step="close" wording={!isOpen ? "cancel" : side === "provider" ? "decline" : "withdraw"} />}
              {can.dispute && <ReasonStep id={id} step="dispute" wording="dispute" />}
            </div>
          </section>
          {accepted && accepted.fee_inr > 0 && (side === "guardian" || (side === "client" && !client?.isJunior)) && ["confirmed", "in_progress", "completed"].includes(request.status) && (
            <PaymentPanel amount={accepted.fee_inr} label={t("servicesModule.request.payment", { service: request.listing_title })} reference={shortReference("SV", id)} />
          )}
          {listing.data && <Link href={`/services/${listing.data.slug}`} className="px-1 text-sm font-medium text-brand-700 hover:underline">{t("servicesModule.request.viewListing")}</Link>}
        </aside>
      </div>
    </div>
  );
}

function Detail({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-ink-500">{label}</dt>
      <dd className="mt-0.5 font-medium break-words text-ink-900">{value}</dd>
      {note && <dd className="mt-1 text-xs leading-relaxed text-ink-500">{note}</dd>}
    </div>
  );
}
