import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { buildProfilePhotoUrl } from "@/lib/storage/profile-photo";

export interface MemberCard {
  userId: string;
  displayName: string;
  sportfoId: string | null;
  role: string | null;
  photoUrl: string | null;
  isJunior: boolean;
  isMasked: boolean;
  publicSlug: string | null;
}

// Resolves display details for other members through get_member_cards, which
// masks juniors the viewer has no relationship with. Never read names from
// profile tables directly for this.
export async function getMemberCards(
  supabase: SupabaseClient<Database>,
  userIds: Array<string | null | undefined>,
): Promise<Map<string, MemberCard>> {
  const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.rpc("get_member_cards", { p_user_ids: ids });
  if (error) console.error("get_member_cards failed:", error);
  return new Map(
    (data ?? []).map((row) => [
      row.user_id,
      {
        userId: row.user_id,
        displayName: row.display_name,
        sportfoId: row.sportfo_id,
        role: row.role,
        photoUrl: buildProfilePhotoUrl(row.photo_path),
        isJunior: row.is_junior,
        isMasked: row.is_masked,
        publicSlug: row.public_slug,
      },
    ]),
  );
}
