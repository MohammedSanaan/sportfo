import type { Metadata } from "next";
import Link from "next/link";
import { LinkIcon } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { ToastProvider } from "@/components/workspace/Toaster";
import { ClaimForm } from "@/features/institution/components/ClaimForm";
import { getServerTranslations } from "@/i18n/server";
import { todayInIndia } from "@/lib/format-date";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

// The code is in the address, so keep it out of search and other sites' logs.
export const metadata: Metadata = { title: "Claim your record | SportFo", robots: { index: false, follow: false }, referrer: "no-referrer" };

interface ClaimPreview { organisation: string; org_id: string; initial: string; is_minor: boolean; member_claimed: boolean; guardian_claimed: boolean }

export default async function ClaimPage({ params }: PageProps<"/claim/[token]">) {
  const { token } = await params;
  const [user, supabase, { t }] = await Promise.all([getAuthUser(), createClient(), getServerTranslations()]);
  const { data, error } = await supabase.rpc("get_claim_preview", { p_code: token });
  if (error) throw new Error(`get_claim_preview failed: ${error.message}`);
  const preview = data as unknown as ClaimPreview | null;
  if (!preview || (preview.member_claimed && (preview.guardian_claimed || !preview.is_minor))) {
    return <Container className="flex flex-col gap-8 py-10 sm:py-14"><EmptyState icon={LinkIcon} title={t("institutionModule.claim.invalidTitle")} description={t("institutionModule.claim.invalidDescription")} /></Container>;
  }
  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <ToastProvider>
        <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
          <header>
            <h1 className="text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{t("institutionModule.claim.title")}</h1>
            <p className="mt-3 leading-relaxed text-ink-600">{t("institutionModule.claim.intro", { organisation: preview.organisation, initial: preview.initial })}</p>
          </header>
          <Panel>
            {user ? <ClaimForm code={token} isMinor={preview.is_minor} memberClaimed={preview.member_claimed} guardianClaimed={preview.guardian_claimed} today={todayInIndia()} /> : (
              <>
                <Link href={`/auth?next=${encodeURIComponent(`/claim/${token}`)}`} className={buttonClass("primary", "w-full")}>{t("institutionModule.claim.signIn")}</Link>
                <p className="mt-3 text-sm text-ink-500">{t("institutionModule.claim.signInHelp")}</p>
              </>
            )}
          </Panel>
          <div className="flex flex-col gap-3 text-sm leading-relaxed text-ink-600">
            {preview.is_minor && <p>{t("institutionModule.claim.minorNote")}</p>}
            <p>{t("institutionModule.claim.sharing", { organisation: preview.organisation })}</p>
            <p>{t("institutionModule.claim.notYou")}</p>
          </div>
          {user && <div className="-ml-5"><ReportButton entityType="organisation" entityId={preview.org_id} /></div>}
        </div>
      </ToastProvider>
    </Container>
  );
}
