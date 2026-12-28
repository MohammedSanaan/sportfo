import type { Metadata } from "next";
import Link from "next/link";
import { MailOpen } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { Pager } from "@/features/talent/components/Pager";
import { AthleteTabs } from "@/features/talent/components/Tabs";
import { PAGE_SIZE, pageNumber } from "@/features/talent/constants";
import { loadTalentPeople } from "@/features/talent/data";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Talent invitations | SportFo" };

export default async function InvitationsPage({ searchParams }: PageProps<"/workspace/talent/me/invitations">) {
  const { user, access, supabase } = await requireUser("/workspace/talent/me/invitations");
  const { t, m, locale } = await getTalentStrings();
  const page = pageNumber((await searchParams).page);
  const ids = await loadTalentPeople(supabase, user.id, access);
  const { data, error, count } = await supabase.from("talent_invitations").select("*, organisations(name)", { count: "exact" }).in("athlete_user_id", ids).order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) console.error("load invitations failed:", error);
  const people = await getMemberCards(supabase, (data ?? []).flatMap((item) => [item.athlete_user_id, item.invited_by]));
  const today = todayInIndia();
  return (
    <>
      <PageHeader title={m("me.invitationsTitle")} description={m("me.invitationsHint")} />
      <AthleteTabs active="invitations" m={m} />
      {error ? <p role="alert" className="text-sm text-red-700">{m("errors.load")}</p> : !data?.length ? <EmptyState icon={MailOpen} title={m("me.noInvitations")} description={m("me.noInvitationsHint")} /> : (
        <>
          <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {data.map((item) => {
              const status = item.status === "pending" && item.respond_by < today ? "expired" : item.status;
              return (
                <li key={item.id}>
                  <Link href={`/workspace/talent/invitations/${item.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted">
                    <span className="min-w-0"><span className="block text-[15px] font-semibold text-ink-900">{item.organisations?.name ?? people.get(item.invited_by ?? "")?.displayName ?? m("person")}</span>
                      <span className="text-sm text-ink-500">{[item.athlete_user_id !== user.id && people.get(item.athlete_user_id)?.displayName, item.sport, item.trial_at && formatDateTime(item.trial_at, locale), status === "pending" && m("invite.replyBy", { date: formatDate(item.respond_by, locale) })].filter(Boolean).join(" · ")}</span></span>
                    {item.outcome ? <StatusPill status={item.outcome} tone={item.outcome === "selected" ? "success" : "neutral"} label={m(`outcomes.${item.outcome}`)} /> : <StatusPill status={status} label={t(`workspace.status.${status}`)} />}
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pager page={page} total={count ?? 0} size={PAGE_SIZE} path="/workspace/talent/me/invitations" params={{}} />
        </>
      )}
    </>
  );
}
