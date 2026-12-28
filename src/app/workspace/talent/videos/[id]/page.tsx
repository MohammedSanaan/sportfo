import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { DeleteVideo, ShareVideo, type ShareTarget } from "@/features/talent/components/AthleteForms";
import { VideoPlayer } from "@/features/talent/components/VideoPlayer";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Video | SportFo" };

export default async function VideoPage({ params }: PageProps<"/workspace/talent/videos/[id]">) {
  const { id } = await params;
  const { user, supabase } = await requireUser(`/workspace/talent/videos/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { m, locale } = await getTalentStrings();
  const { data: video, error } = await supabase.from("talent_videos").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Loading video failed: ${error.message}`);
  if (!video) notFound();
  const mine = video.user_id === user.id;
  const [observations, shares, invitations] = await Promise.all([
    supabase.from("talent_video_observations").select("*").eq("video_id", id).order("at_seconds").limit(200),
    mine ? supabase.from("talent_video_shares").select("grantee_user_id, grantee_org_id").eq("video_id", id) : null,
    mine ? supabase.from("talent_invitations").select("org_id, invited_by, organisations(name)").eq("athlete_user_id", user.id).in("status", ["pending", "accepted"]) : null,
  ]);
  for (const result of [observations, shares, invitations]) if (result?.error) console.error("load video details failed:", result.error);
  const people = await getMemberCards(supabase, [video.user_id, ...(observations.data ?? []).map((item) => item.author_id), ...(invitations?.data ?? []).map((item) => item.invited_by), ...(shares?.data ?? []).map((item) => item.grantee_user_id)]);
  const shared = (shares?.data ?? []).map((share) => (share.grantee_org_id ? `org:${share.grantee_org_id}` : `user:${share.grantee_user_id}`));
  // People who invited this athlete, plus anyone it is already shared with.
  const targets = new Map<string, ShareTarget>();
  for (const invitation of invitations?.data ?? []) {
    const value = invitation.org_id ? `org:${invitation.org_id}` : `user:${invitation.invited_by}`;
    targets.set(value, { value, label: invitation.organisations?.name ?? people.get(invitation.invited_by ?? "")?.displayName ?? m("person") });
  }
  const missing = (shares?.data ?? []).filter((share) => share.grantee_org_id && !targets.has(`org:${share.grantee_org_id}`)).map((share) => share.grantee_org_id as string);
  const names = missing.length ? await supabase.from("organisations").select("id, name").in("id", missing) : null;
  for (const share of shares?.data ?? []) {
    const value = share.grantee_org_id ? `org:${share.grantee_org_id}` : `user:${share.grantee_user_id}`;
    if (!targets.has(value)) targets.set(value, { value, label: names?.data?.find((org) => org.id === share.grantee_org_id)?.name ?? people.get(share.grantee_user_id ?? "")?.displayName ?? m("person") });
  }
  return (
    <>
      <PageHeader title={video.title} description={[people.get(video.user_id)?.displayName, video.sport, formatDate(video.recorded_on, locale)].filter(Boolean).join(" · ")}
        back={mine ? { href: "/workspace/talent/me/videos", label: m("me.tabs.videos") } : { href: `/workspace/talent/athletes/${video.user_id}`, label: m("profile.title") }}
        actions={mine ? <DeleteVideo videoId={id} /> : <ReportButton entityType="member" entityId={video.user_id} />} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <VideoPlayer videoId={id} url={video.url} title={video.title} observations={(observations.data ?? []).map((item) => ({ id: item.id, atSeconds: item.at_seconds, note: item.note, author: people.get(item.author_id)?.displayName ?? m("person"), mine: item.author_id === user.id }))} />
        {mine && <Panel title={m("video.sharing")}><ShareVideo videoId={id} visibility={video.visibility} shared={shared} targets={[...targets.values()]} /></Panel>}
      </div>
    </>
  );
}
