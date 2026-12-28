import type { Metadata } from "next";
import Link from "next/link";
import { UsersRound } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { buttonClass } from "@/components/workspace/button-class";
import { isClaimType } from "@/features/verification/claims";
import { ClaimForm } from "@/features/verification/components/ClaimForm";
import { getVaultDocuments } from "@/features/verification/vault-documents";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Verify something | SportFo" };

export default async function NewClaimPage({ searchParams }: PageProps<"/workspace/verification/new">) {
  const [{ user, access, supabase }, params, { t, locale }] = await Promise.all([requireUser("/workspace/verification/new"), searchParams, getServerTranslations()]);
  const type = typeof params.type === "string" && isClaimType(params.type) ? params.type : "identity";
  let consented = true;
  if (access.is_minor) {
    const { data } = await supabase.from("guardian_consents").select("id, guardian_links!inner(status)").eq("child_user_id", user.id)
      .eq("purpose", "platform_participation").eq("status", "granted").eq("guardian_links.status", "verified").limit(1);
    consented = (data?.length ?? 0) > 0;
  }
  return (
    <>
      <PageHeader title={t("verificationModule.form.title")} description={t("verificationModule.form.description")} back={{ href: "/workspace/verification", label: t("verificationModule.detail.back") }} />
      {consented ? (
        <Panel className="max-w-3xl"><ClaimForm initialType={type} documents={await getVaultDocuments(supabase, user.id, locale)} /></Panel>
      ) : (
        <EmptyState
          icon={UsersRound}
          title={t("verificationModule.form.consentTitle")}
          description={t("verificationModule.form.consent")}
          action={<Link href="/workspace/guardian" className={buttonClass()}>{t("verificationModule.form.consentAction")}</Link>}
        />
      )}
    </>
  );
}
