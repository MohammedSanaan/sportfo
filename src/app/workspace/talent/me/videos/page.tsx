import type { Metadata } from "next";
import Link from "next/link";
import { Video } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { AddVideo } from "@/features/talent/components/AthleteForms";
import { AthleteTabs } from "@/features/talent/components/Tabs";
import { loadTalentPeople } from "@/features/talent/data";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Video evidence | SportFo" };

export default async function MyVideosPage() {
  const { user, access, supabase } = await requireUser("/workspace/talent/me/videos");
  const { m, locale } = await getTalentStrings();
  const ids = await loadTalentPeople(supabase, user.id, access);
  const [videos, consent, sport, people] = await Promise.all([
    supabase.from("talent_videos").select("*").in("user_id", ids).order("created_at", { ascending: false }).limit(200),
    supabase.from("guardian_consents").select("id").eq("child_user_id", user.id).eq("purpose", "media").eq("status", "granted").limit(1),
    supabase.from("athlete_sports").select("primary_sport").limit(1).maybeSingle(),
    getMemberCards(supabase, ids),
  ]);
  if (videos.error) console.error("load videos failed:", videos.error);
  const allowed = !access.is_minor || Boolean(consent.data?.length);
  const canAdd = ids.includes(user.id) && allowed;
  const add = canAdd ? <AddVideo sport={sport.data?.primary_sport ?? null} today={todayInIndia()} /> : undefined;
  return (
    <>
      <PageHeader title={m("video.listTitle")} description={m("video.listHint")} actions={videos.data?.length ? add : undefined} />
      <AthleteTabs active="videos" m={m} />
      {!allowed && <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">{m("video.errors.consent")}</p>}
      {videos.error ? <p role="alert" className="text-sm text-red-700">{m("errors.load")}</p> : !videos.data?.length ? <EmptyState icon={Video} title={m("video.empty")} description={m("video.emptyHint")} action={add} /> : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
          {videos.data.map((video) => (
            <li key={video.id}>
              <Link href={`/workspace/talent/videos/${video.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted">
                <span className="min-w-0"><span className="block text-[15px] font-semibold break-words text-ink-900">{video.title}</span><span className="text-sm text-ink-500">{[video.user_id !== user.id && people.get(video.user_id)?.displayName, video.sport, formatDate(video.recorded_on, locale)].filter(Boolean).join(" · ")}</span></span>
                <StatusPill status={video.visibility} tone={video.visibility === "private" ? "neutral" : "info"} label={m(`video.visibility.${video.visibility}`)} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
