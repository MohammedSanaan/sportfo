import Link from "next/link";
import { Panel } from "@/components/workspace/Panel";
import { getServerTranslations } from "@/i18n/server";
import { getAccess } from "@/lib/access/get-access";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { ListingForm } from "./components/ListingForm";
import { LISTABLE_ROLES } from "./people";

/**
 * Lets an adult with a non-athlete registration opt in to the public people
 * directory. Renders nothing for everyone else. Needs a ToastProvider above
 * it (workspace pages have one).
 */
export async function PublicListingPanel() {
  const [user, access] = await Promise.all([getAuthUser(), getAccess()]);
  const roles = access.registrations.filter((type) => (LISTABLE_ROLES as readonly string[]).includes(type));
  if (!user || access.is_minor || roles.length === 0) return null;
  const { t } = await getServerTranslations();
  const supabase = await createClient();
  const { data: listing, error } = await supabase.from("member_listings").select("*").eq("user_id", user.id).maybeSingle();
  if (error) {
    console.error("Loading listing failed:", error);
    return null;
  }
  const live = listing?.is_listed && !listing.hidden_reason;
  return (
    <Panel
      title={t("organisationsModule.listing.title")}
      description={t("organisationsModule.listing.description")}
      action={live && <Link href={`/people/${listing.slug}`} className="flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">{t("organisationsModule.listing.view")}</Link>}
    >
      {listing?.hidden_reason && <p role="status" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t("organisationsModule.listing.hidden", { reason: listing.hidden_reason })}</p>}
      <ListingForm roles={roles} listing={listing} />
    </Panel>
  );
}
