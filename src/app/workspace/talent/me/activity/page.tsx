import type { Metadata } from "next";
import { Eye } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Pager } from "@/features/talent/components/Pager";
import { AthleteTabs } from "@/features/talent/components/Tabs";
import { PAGE_SIZE, pageNumber } from "@/features/talent/constants";
import { loadTalentPeople } from "@/features/talent/data";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Who viewed your profile | SportFo" };

export default async function ActivityPage({ searchParams }: PageProps<"/workspace/talent/me/activity">) {
  const { user, access, supabase } = await requireUser("/workspace/talent/me/activity");
  const { m, locale } = await getTalentStrings();
  const page = pageNumber((await searchParams).page);
  const ids = await loadTalentPeople(supabase, user.id, access);
  const { data, error, count } = await supabase.from("talent_profile_views").select("*, organisations(name)", { count: "exact" }).in("athlete_user_id", ids).order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) console.error("load views failed:", error);
  const people = await getMemberCards(supabase, (data ?? []).flatMap((view) => [view.viewer_id, view.athlete_user_id]));
  return (
    <>
      <PageHeader title={m("me.activityTitle")} description={m("me.activityHint")} />
      <AthleteTabs active="activity" m={m} />
      {error ? <p role="alert" className="text-sm text-red-700">{m("errors.load")}</p> : !data?.length ? <EmptyState icon={Eye} title={m("me.noViews")} description={m("me.noViewsHint")} /> : (
        <>
          <ul className="divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
            {data.map((view) => {
              const viewer = people.get(view.viewer_id);
              return (
                <li key={view.id} className="flex items-start gap-4 px-5 py-4">
                  <AthleteAvatar fullName={viewer?.displayName ?? null} photoUrl={viewer?.photoUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-ink-900">{viewer?.displayName ?? m("person")}{view.organisations && <span className="font-normal text-ink-600">, {view.organisations.name}</span>}</p>
                    <p className="mt-0.5 text-sm text-ink-600">{view.athlete_user_id === user.id ? m("me.reason", { purpose: m(`purposes.${view.purpose}`) }) : m("me.reasonFor", { name: people.get(view.athlete_user_id)?.displayName ?? m("person"), purpose: m(`purposes.${view.purpose}`) })}</p>
                    <p className="mt-0.5 text-sm text-ink-500">{formatDateTime(view.created_at, locale)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <Pager page={page} total={count ?? 0} size={PAGE_SIZE} path="/workspace/talent/me/activity" params={{}} />
        </>
      )}
    </>
  );
}
