import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { isFeedOn } from "@/features/network/data";
import { PostForm } from "@/features/network/PostForm";
import { toSharePath } from "@/features/network/share-link";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Write a post | SportFo" };

// ?share=/events/some-event starts the post with that link filled in.
export default async function NewPostPage({ searchParams }: PageProps<"/workspace/network/new">) {
  const { share } = await searchParams;
  const { user, access, supabase } = await requireUser("/workspace/network/new");
  const { t } = await getServerTranslations();
  if (!(await isFeedOn(supabase))) redirect("/workspace/network");

  const consents = new Set<string>();
  if (access.is_minor) {
    const { data, error } = await supabase.from("guardian_consents").select("purpose").eq("child_user_id", user.id).eq("status", "granted");
    if (error) console.error("guardian_consents failed:", error);
    data?.forEach((row) => consents.add(row.purpose));
  }
  const has = (purpose: string) => !access.is_minor || consents.has(purpose);
  const canPostWidely = has("profile_visibility");
  const blocked = !has("platform_participation") ? "juniorNeedsConsent" : !canPostWidely && access.organisations.length === 0 ? "juniorNeedsOrg" : null;

  return (
    <>
      <PageHeader
        title={t("networkModule.form.title")}
        description={access.is_minor && !canPostWidely && !blocked ? t("networkModule.form.juniorOrgOnly") : undefined}
        back={{ href: "/workspace/network", label: t("networkModule.title") }}
      />
      {blocked ? (
        <EmptyState
          icon={ShieldCheck}
          title={t("networkModule.form.juniorBlocked")}
          description={t(`networkModule.form.${blocked}`)}
          action={<Link href="/workspace/guardian" className={buttonClass()}>{t("networkModule.form.consentLink")}</Link>}
        />
      ) : (
        <Panel className="max-w-3xl">
          <PostForm
            meId={user.id}
            canPostWidely={canPostWidely}
            canSharePhotos={has("media")}
            initialLink={typeof share === "string" ? (toSharePath(share, ["localhost"]) ?? "") : ""}
            organisations={access.organisations.map((org) => ({
              id: org.id,
              name: org.name,
              canPostAs: !access.is_minor && ["owner", "admin", "organiser"].includes(org.role),
              verified: org.verification_status === "verified",
            }))}
          />
        </Panel>
      )}
    </>
  );
}
