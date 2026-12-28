import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, BadgeCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { buttonClass } from "@/components/workspace/button-class";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { StatusPill } from "@/components/workspace/StatusPill";
import { ToastProvider } from "@/components/workspace/Toaster";
import { jobPostingJsonLd } from "@/features/jobs/json-ld";
import { OrgLogo } from "@/features/organisations/components/OrgLogo";
import { getServerTranslations } from "@/i18n/server";
import { getAccess } from "@/lib/access/get-access";
import { todayInIndia } from "@/lib/format-date";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { isSafeExternalUrl } from "@/lib/url";
import { blocksApplying, checkEligibility, effectiveStatus, managePath, postingHref, type PostingKind } from "../posting";
import { getEligibilityProfile, getPosting } from "../queries";
import { EligibilityPanel } from "./EligibilityPanel";
import { PostingFacts, PostingText } from "./PostingContent";
import { SaveButton } from "./SaveButton";
import { ViewCounter } from "./ViewCounter";

/** The public page behind /opportunities/[slug] and /jobs/[slug]. */
export async function PostingPage({ kind, slug }: { kind: PostingKind; slug: string }) {
  const posting = await getPosting(kind, slug);
  if (!posting) notFound();
  const [{ t }, user, access, profile, supabase] = await Promise.all([getServerTranslations(), getAuthUser(), getAccess(), getEligibilityProfile(), createClient()]);
  const org = posting.organisations;
  const [{ data: application }, { data: save }] = user
    ? await Promise.all([
        supabase.from("applications").select("id, status").eq("posting_id", posting.id).eq("applicant_id", user.id).neq("status", "withdrawn").maybeSingle(),
        supabase.from("posting_saves").select("posting_id").eq("posting_id", posting.id).eq("user_id", user.id).maybeSingle(),
      ])
    : [{ data: null }, { data: null }];

  const isJob = kind === "job";
  const strings = isJob ? "jobsModule" : "opportunitiesModule";
  const href = postingHref(kind, slug);
  const status = effectiveStatus(posting, todayInIndia());
  const isOpen = status === "published";
  const checks = profile ? checkEligibility(posting, profile) : [];
  const membership = access.organisations.find((item) => item.id === posting.org_id);
  const canManage = membership && ["owner", "admin", "recruiter", ...(isJob ? [] : ["organiser"])].includes(membership.role);
  const isPublic = ["published", "paused", "closed"].includes(posting.status);

  const action = !isOpen || canManage ? null : application ? (
    <Link href={`/workspace/applications/${application.id}`} className={buttonClass("primary", "w-full")}>{t("opportunitiesModule.detail.viewApplication")}</Link>
  ) : posting.method === "external" ? (
    isSafeExternalUrl(posting.external_url) && (
      <a href={posting.external_url} target="_blank" rel="noopener noreferrer nofollow" className={buttonClass("primary", "w-full")}>
        {t("opportunitiesModule.detail.applyExternal")}<ArrowUpRight aria-hidden className="h-4 w-4" />
      </a>
    )
  ) : !user ? (
    <Link href={`/auth?next=${encodeURIComponent(`${href}/apply`)}`} className={buttonClass("primary", "w-full")}>{t("opportunitiesModule.detail.signIn")}</Link>
  ) : blocksApplying(checks) ? null : (
    <Link href={`${href}/apply`} className={buttonClass("primary", "w-full")}>{t("opportunitiesModule.detail.apply")}</Link>
  );

  return (
    <ToastProvider>
      {isJob && isOpen && org && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jobPostingJsonLd(posting, org) }} />}
      {isOpen && <ViewCounter id={posting.id} />}
      <Container className="flex flex-col gap-8 py-10 sm:py-14">
        <PageHeader title={posting.title} back={{ href: isJob ? "/jobs" : "/opportunities", label: t(`${strings}.detail.back`) }} />
        {org && (
          <div className="-mt-3 flex items-center gap-3">
            <OrgLogo path={org.logo_path} />
            <div className="min-w-0 text-sm">
              <Link href={`/organisations/${org.slug}`} className="font-semibold break-words text-ink-900 hover:text-brand-700">{org.name}</Link>
              {org.verification_status === "verified" && (
                <p className="mt-0.5 flex items-center gap-1.5 text-ink-500"><BadgeCheck aria-hidden className="h-4 w-4 text-brand-600" />{t("opportunitiesModule.detail.verifiedOrg")}</p>
              )}
            </div>
          </div>
        )}
        {!isOpen && (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-border-default bg-surface px-5 py-4 text-sm text-ink-700">
            <StatusPill status={status} label={t(`workspace.status.${status}`)} />
            {t(`opportunitiesModule.detail.closed.${isPublic ? status : "other"}`)}
          </div>
        )}
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:order-2">
            <Panel>
              <div className="flex flex-col gap-2.5 not-empty:mb-6">
                {action}
                {user && !canManage && (isOpen || save) && <SaveButton id={posting.id} saved={Boolean(save)} />}
                {canManage && membership && (
                  <Link href={managePath(membership.slug, kind, posting.id)} className={buttonClass("secondary", "w-full")}>{t("opportunitiesModule.detail.manage")}</Link>
                )}
              </div>
              <PostingFacts posting={posting} />
              {isOpen && posting.method === "external" && <p className="mt-4 text-sm leading-relaxed text-ink-500">{t("opportunitiesModule.detail.externalNote")}</p>}
              {(isJob || posting.fee_amount > 0) && <p className="mt-4 text-sm leading-relaxed text-ink-500">{t(`${strings}.detail.feeNote`)}</p>}
            </Panel>
          </aside>
          <div className="flex min-w-0 flex-col gap-8">
            <PostingText posting={posting} />
            {isOpen && !canManage && <EligibilityPanel posting={posting} profile={profile} checks={checks} />}
            {user && isPublic && !canManage && <div className="-ml-5"><ReportButton entityType={kind} entityId={posting.id} /></div>}
          </div>
        </div>
      </Container>
    </ToastProvider>
  );
}
