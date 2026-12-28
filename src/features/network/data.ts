import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { getMemberCards } from "@/lib/access/member-cards";
import { buildProfilePhotoUrl } from "@/lib/storage/profile-photo";

type Client = SupabaseClient<Database>;
type PostRow = Database["public"]["Functions"]["get_feed"]["Returns"][number];

export const POST_KINDS = ["update", "achievement", "opportunity", "event", "support"] as const;
export const POST_BUCKET = "post-media";
const IMAGE_LINK_SECONDS = 60 * 60;

export interface Post {
  id: string;
  isMine: boolean;
  authorId: string;
  author: { name: string; photoUrl: string | null; href: string | null };
  org: { id: string; name: string; slug: string; verified: boolean } | null;
  kind: string;
  body: string;
  audience: "public" | "organisation" | "connections";
  audienceOrgName: string | null;
  link: { href: string; title: string | null } | null;
  isAnnouncement: boolean;
  removed: { reason: string | null } | null;
  createdAt: string;
  images: { url: string; alt: string }[];
  likes: number;
  comments: number;
  liked: boolean;
  isFollowing: boolean;
  canDelete: boolean;
}

/** Adds names and one-hour photo links to rows the database already authorised. */
export async function hydratePosts(supabase: Client, meId: string, rows: PostRow[]): Promise<Post[]> {
  const imagesOf = (row: PostRow) => row.images as { path: string; alt: string }[];
  const paths = rows.flatMap((row) => imagesOf(row).map((image) => image.path));
  const orgIds = [...new Set(rows.map((row) => row.org_id).filter(Boolean))];
  const [cards, signed, logos] = await Promise.all([
    getMemberCards(supabase, rows.map((row) => row.author_id)),
    paths.length > 0 ? supabase.storage.from(POST_BUCKET).createSignedUrls(paths, IMAGE_LINK_SECONDS) : null,
    orgIds.length > 0 ? supabase.from("organisations").select("id, logo_path").in("id", orgIds) : null,
  ]);
  if (signed?.error) console.error("createSignedUrls failed:", signed.error);
  const urls = new Map((signed?.data ?? []).map((item) => [item.path, item.signedUrl]));
  const logoOf = new Map((logos?.data ?? []).map((org) => [org.id, buildProfilePhotoUrl(org.logo_path)]));

  return rows.map((row) => {
    const card = cards.get(row.author_id);
    return {
      id: row.id,
      isMine: row.author_id === meId,
      authorId: row.author_id,
      author: row.org_id
        ? { name: row.org_name, photoUrl: logoOf.get(row.org_id) ?? null, href: `/organisations/${row.org_slug}` }
        : { name: card?.displayName ?? "SportFo member", photoUrl: card?.photoUrl ?? null, href: card?.publicSlug ? `/a/${card.publicSlug}` : null },
      org: row.org_id ? { id: row.org_id, name: row.org_name, slug: row.org_slug, verified: row.org_verified } : null,
      kind: row.kind,
      body: row.body,
      audience: row.audience as Post["audience"],
      audienceOrgName: row.audience_org_name,
      link: row.link_href ? { href: row.link_href, title: row.link_title } : null,
      isAnnouncement: row.is_announcement,
      removed: row.status === "removed" ? { reason: row.removed_reason } : null,
      createdAt: row.created_at,
      images: imagesOf(row).flatMap((image) => {
        const url = urls.get(image.path);
        return url ? [{ url, alt: image.alt }] : [];
      }),
      likes: row.like_count,
      comments: row.comment_count,
      liked: row.liked,
      isFollowing: row.is_following,
      canDelete: row.can_delete,
    };
  });
}

export async function isFeedOn(supabase: Client): Promise<boolean> {
  const { data } = await supabase.from("app_settings").select("value").eq("key", "features").maybeSingle();
  return (data?.value as { network?: boolean } | null | undefined)?.network !== false;
}
