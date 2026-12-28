import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { Container } from "@/components/ui/Container";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { ToastProvider } from "@/components/workspace/Toaster";
import { TakeDownListing } from "@/features/directory/components/ListingForm";
import { FollowButton } from "@/features/network/FollowButton";
import { getServerTranslations } from "@/i18n/server";
import { getAccess, hasPlatformRole } from "@/lib/access/get-access";
import { buildProfilePhotoUrl } from "@/lib/storage/profile-photo";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

const loadMember = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_member", { p_slug: slug }).maybeSingle();
  if (error) throw new Error(`Loading member failed: ${error.message}`);
  return data;
});

export async function generateMetadata({ params }: PageProps<"/people/[slug]">): Promise<Metadata> {
  const member = await loadMember((await params).slug);
  return member ? { title: `${member.display_name} | SportFo`, description: member.headline } : { title: "Person not found | SportFo" };
}

export default async function PersonPage({ params }: PageProps<"/people/[slug]">) {
  const member = await loadMember((await params).slug);
  if (!member) notFound();
  const [user, access, { t: translate }] = await Promise.all([getAuthUser(), getAccess(), getServerTranslations()]);
  const canFollow = user !== null && user.id !== member.user_id;
  const follow = canFollow
    ? await (await createClient()).from("follows").select("id").eq("follower_id", user.id).eq("followed_user_id", member.user_id).maybeSingle()
    : null;
  const t = (key: string) => translate(`organisationsModule.${key}`);
  const organisations = member.organisations as unknown as Array<{ slug: string; name: string; title: string | null; role: string }>;

  return (
    <Container className="flex max-w-4xl flex-col gap-8 py-10 sm:py-14">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <AthleteAvatar fullName={member.display_name} size="lg" photoUrl={buildProfilePhotoUrl(member.photo_path)} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight break-words text-ink-900 sm:text-3xl">{member.display_name}</h1>
          <p className="mt-2 text-[15px] leading-relaxed break-words text-ink-700">{member.headline}</p>
          <p className="mt-2 text-sm text-ink-500">{[t(`people.kinds.${member.kind}`), [member.city, member.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</p>
        </div>
        {canFollow && (
          <ToastProvider>
            <div className="flex flex-wrap gap-2.5">
              <FollowButton userId={member.user_id} following={Boolean(follow?.data)} />
              <ReportButton entityType="member" entityId={member.user_id} />
              {hasPlatformRole(access, "moderator") && <TakeDownListing slug={member.slug} />}
            </div>
          </ToastProvider>
        )}
      </header>
      {member.about && <Panel title={t("public.about")}><p className="max-w-prose text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{member.about}</p></Panel>}
      {(member.sports.length > 0 || organisations.length > 0) && (
        <Panel title={t("public.details")}>
          <dl className="flex flex-col gap-4 text-sm">
            {member.sports.length > 0 && <div><dt className="text-ink-500">{t("fields.sports")}</dt><dd className="mt-1 font-medium text-ink-900">{member.sports.join(", ")}</dd></div>}
            {organisations.length > 0 && (
              <div>
                <dt className="text-ink-500">{t("list.title")}</dt>
                {organisations.map((org) => (
                  <dd key={org.slug} className="mt-1 text-ink-600"><Link href={`/organisations/${org.slug}`} className="font-medium text-brand-700 hover:underline">{org.name}</Link>, {org.title ?? t(`roles.${org.role}.label`)}</dd>
                ))}
              </div>
            )}
          </dl>
        </Panel>
      )}
      <p className="text-sm leading-relaxed text-ink-500">{t("people.selfReported")}</p>
    </Container>
  );
}
