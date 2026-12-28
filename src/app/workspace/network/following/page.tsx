import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { TabLinks } from "@/components/workspace/TabLinks";
import { BlockButton } from "@/features/network/BlockButton";
import { FollowButton } from "@/features/network/FollowButton";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { buildProfilePhotoUrl } from "@/lib/storage/profile-photo";

export const metadata: Metadata = { title: "Following | SportFo" };

const PAGE_SIZE = 20;
const PATH = "/workspace/network/following";

export default async function FollowingPage({ searchParams }: PageProps<"/workspace/network/following">) {
  const query = await searchParams;
  const { user, supabase } = await requireUser(PATH);
  const { t } = await getServerTranslations();
  const followers = query.tab === "followers";
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const from = (page - 1) * PAGE_SIZE;

  const { data, error, count } = await supabase
    .from("follows")
    .select("id, follower_id, followed_user_id, followed_org_id, organisations(name, slug, logo_path)", { count: "exact" })
    .eq(followers ? "followed_user_id" : "follower_id", user.id)
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  // Past the last page PostgREST answers "range not satisfiable"; show it as empty.
  if (error && error.code !== "PGRST103") throw new Error(`follows failed: ${error.message}`);
  const rows = data ?? [];
  const personOf = (row: (typeof rows)[number]) => (followers ? row.follower_id : row.followed_user_id);
  const people = rows.map(personOf).filter((id): id is string => Boolean(id));
  const [cards, reverse] = await Promise.all([
    getMemberCards(supabase, people),
    people.length === 0 ? null : followers
      ? supabase.from("follows").select("followed_user_id").eq("follower_id", user.id).in("followed_user_id", people)
      : supabase.from("follows").select("follower_id").eq("followed_user_id", user.id).in("follower_id", people),
  ]);
  const mutual = new Set((reverse?.data ?? []).map((row) => ("follower_id" in row ? row.follower_id : row.followed_user_id)));
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const hrefFor = (tab: string | null, to = 1) => {
    const params = new URLSearchParams({ ...(tab && { tab }), ...(to > 1 && { page: String(to) }) });
    return params.size > 0 ? `${PATH}?${params}` : PATH;
  };
  const tab = followers ? "followers" : null;

  return (
    <>
      <PageHeader
        title={t("networkModule.people.title")}
        description={t("networkModule.people.description")}
        back={{ href: "/workspace/network", label: t("networkModule.title") }}
        actions={<Link href="/people" className={buttonClass("secondary")}>{t("networkModule.people.findPeople")}</Link>}
      />
      <TabLinks
        label={t("networkModule.people.tabs.label")}
        tabs={[
          { href: hrefFor(null), label: t("networkModule.people.tabs.following"), active: !followers },
          { href: hrefFor("followers"), label: t("networkModule.people.tabs.followers"), active: followers },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t(`networkModule.people.${followers ? "emptyFollowers" : "emptyFollowing"}`)}
          description={t(followers ? "networkModule.people.emptyFollowersDescription" : "networkModule.empty.followingDescription")}
          action={!followers && <Link href="/organisations" className={buttonClass("secondary")}>{t("networkModule.empty.organisations")}</Link>}
        />
      ) : (
        <ul className="max-w-3xl divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
          {rows.map((row) => {
            const person = personOf(row);
            const card = person ? cards.get(person) : undefined;
            const name = card?.displayName ?? row.organisations?.name ?? "SportFo member";
            const href = card ? (card.publicSlug ? `/a/${card.publicSlug}` : null) : row.organisations ? `/organisations/${row.organisations.slug}` : null;
            const isMutual = Boolean(person && mutual.has(person));
            return (
              <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
                <AthleteAvatar fullName={name} photoUrl={card ? card.photoUrl : buildProfilePhotoUrl(row.organisations?.logo_path)} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold break-words text-ink-900">{href ? <Link href={href} className="hover:text-brand-700 hover:underline">{name}</Link> : name}</p>
                  {(!person || isMutual) && <p className="text-sm text-ink-500">{t(`networkModule.people.${person ? "connection" : "organisation"}`)}</p>}
                </div>
                {person
                  ? <FollowButton userId={person} following={!followers || isMutual} name={name} />
                  : <FollowButton orgId={row.followed_org_id!} following name={name} />}
                {followers && person && <BlockButton userId={person} name={name} />}
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label={t("networkModule.people.tabs.label")} className="flex items-center gap-3 text-sm text-ink-600">
          {page > 1 && <Link href={hrefFor(tab, page - 1)} className={buttonClass("secondary")}>{t("workspace.previous")}</Link>}
          {t("workspace.pageOf", { page, total: pages })}
          {page < pages && <Link href={hrefFor(tab, page + 1)} className={buttonClass("secondary")}>{t("workspace.next")}</Link>}
        </nav>
      )}
    </>
  );
}
