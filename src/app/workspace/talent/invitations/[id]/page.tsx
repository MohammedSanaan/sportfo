import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { RespondInvitation } from "@/features/talent/components/AthleteForms";
import { Facts } from "@/features/talent/components/fields";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Talent invitation | SportFo" };

export default async function InvitationPage({ params }: PageProps<"/workspace/talent/invitations/[id]">) {
  const { id } = await params;
  const { user, supabase } = await requireUser(`/workspace/talent/invitations/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { t, m, locale } = await getTalentStrings();
  const { data: item, error } = await supabase.from("talent_invitations").select("*, organisations(name, slug)").eq("id", id).maybeSingle();
  if (error) throw new Error(`Loading invitation failed: ${error.message}`);
  if (!item) notFound();
  const [people, guardian] = await Promise.all([
    getMemberCards(supabase, [item.athlete_user_id, item.invited_by]),
    supabase.from("guardian_links").select("id").eq("guardian_user_id", user.id).eq("child_user_id", item.athlete_user_id).eq("status", "verified").maybeSingle(),
  ]);
  const athlete = people.get(item.athlete_user_id);
  const isAthlete = item.athlete_user_id === user.id;
  const isGuardian = Boolean(guardian.data) && Boolean(athlete?.isJunior);
  const mine = isAthlete || isGuardian;
  const late = item.status === "pending" && item.respond_by < todayInIndia();
  const answered = isAthlete ? item.athlete_accepted_at : item.guardian_approved_at;
  const status = late ? "expired" : item.status;
  const sender = item.organisations?.name ?? people.get(item.invited_by ?? "")?.displayName ?? m("person");
  return (
    <>
      <PageHeader title={m("invite.from", { name: sender })} description={isAthlete ? item.sport : m("invite.forAthlete", { name: athlete?.displayName ?? m("person"), sport: item.sport })}
        back={mine ? { href: "/workspace/talent/me/invitations", label: m("me.tabs.invitations") } : { href: item.organisations ? `/workspace/organisations/${item.organisations.slug}/talent/${item.entry_id}` : `/workspace/talent/pipeline/${item.entry_id}`, label: m("tabs.pipeline") }}
        actions={mine ? <ReportButton entityType={item.org_id ? "organisation" : "member"} entityId={item.org_id ?? item.invited_by ?? id} /> : undefined} />
      <div className="flex max-w-3xl flex-col gap-6">
        <div className="flex flex-wrap gap-2.5"><StatusPill status={status} label={t(`workspace.status.${status}`)} />{item.outcome && <StatusPill status={item.outcome} tone={item.outcome === "selected" ? "success" : "neutral"} label={m(`outcomes.${item.outcome}`)} />}</div>
        <Panel>
          <p className="text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-800">{item.message}</p>
          <Facts className="mt-6 border-t border-border-default pt-6" items={[
            { label: m("invite.trialAt"), value: item.trial_at ? formatDateTime(item.trial_at, locale) : m("invite.noTrial") },
            { label: m("invite.location"), value: item.trial_location },
            { label: m("invite.sentBy"), value: people.get(item.invited_by ?? "")?.displayName },
            { label: m("invite.respondBy"), value: formatDate(item.respond_by, locale) },
            { label: m("invite.athleteAnswer"), value: athlete?.isJunior && item.status === "pending" ? m(item.athlete_accepted_at ? "invite.yes" : "invite.notYet") : null },
            { label: m("invite.guardianAnswer"), value: athlete?.isJunior && item.status === "pending" ? m(item.guardian_approved_at ? "invite.yes" : "invite.notYet") : null },
            { label: m("invite.noteLabel"), value: item.response_note },
          ]} />
        </Panel>
        {mine && item.status === "pending" && !late && (
          <Panel title={m(answered ? "invite.halfway" : "invite.reply")} description={m(answered ? (isAthlete ? "invite.waitingGuardian" : "invite.waitingAthlete") : athlete?.isJunior ? "invite.replyHintJunior" : "invite.replyHint")}>
            <RespondInvitation invitationId={id} canAccept={!answered} />
          </Panel>
        )}
        {mine && item.status === "accepted" && item.invited_by && (
          <div className="flex flex-wrap gap-2.5">
            <Link href={`/workspace/messages/new?to=${item.invited_by}&type=talent&id=${id}`} className={buttonClass()}>{m("invite.messageScout")}</Link>
            {item.trial_at && <Link href="/workspace/calendar" className={buttonClass("secondary")}>{m("invite.calendar")}</Link>}
          </div>
        )}
      </div>
    </>
  );
}
