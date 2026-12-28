import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CircleAlert, UserRound } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { ToastProvider } from "@/components/workspace/Toaster";
import { EligibilityPanel } from "@/features/opportunities/components/EligibilityPanel";
import { disclosedValue } from "@/features/opportunities/labels";
import { blocksApplying, checkEligibility, effectiveStatus, postingHref, type PostingKind } from "@/features/opportunities/posting";
import { getEligibilityProfile, getPosting } from "@/features/opportunities/queries";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { todayInIndia } from "@/lib/format-date";
import { PROFILE_FIELDS, type DisclosedFields } from "../status";
import { ApplyForm } from "./ApplyForm";

/** /opportunities/[slug]/apply and /jobs/[slug]/apply. */
export async function ApplyPage({ kind, slug }: { kind: PostingKind; slug: string }) {
  const href = postingHref(kind, slug);
  const { user, supabase } = await requireUser(`${href}/apply`);
  const posting = await getPosting(kind, slug);
  if (!posting) notFound();
  if (posting.method === "external") redirect(href);
  const { data: existing } = await supabase.from("applications").select("id").eq("posting_id", posting.id).eq("applicant_id", user.id).neq("status", "withdrawn").maybeSingle();
  if (existing) redirect(`/workspace/applications/${existing.id}`);

  const [{ t }, profile, { data: disclosable, error }, { data: documents }] = await Promise.all([
    getServerTranslations(),
    getEligibilityProfile(),
    supabase.rpc("get_my_disclosable_profile"),
    supabase.from("member_documents").select("id, title, category").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (error) throw new Error(`Loading your details failed: ${error.message}`);
  const checks = profile ? checkEligibility(posting, profile) : [];
  const values = (disclosable ?? {}) as DisclosedFields;
  const status = effectiveStatus(posting, todayInIndia());

  return (
    <ToastProvider>
      <Container className="flex flex-col gap-8 py-10 sm:py-14">
        <PageHeader title={t("jobsModule.apply.title", { title: posting.title })} back={{ href, label: t("jobsModule.apply.back") }} />
        <div className="flex max-w-3xl flex-col gap-6">
          {status !== "published" ? (
            <EmptyState icon={CircleAlert} title={t("jobsModule.apply.closed")} description={t(`opportunitiesModule.detail.closed.${["paused", "closed", "expired"].includes(status) ? status : "other"}`)} />
          ) : !values.full_name ? (
            <EmptyState icon={UserRound} title={t("jobsModule.apply.noProfile")} description={t("jobsModule.apply.noProfileHint")}
              action={<Link href="/workspace/profile" className={buttonClass("primary")}>{t("jobsModule.apply.finishProfile")}</Link>} />
          ) : blocksApplying(checks) ? (
            <EligibilityPanel posting={posting} profile={profile} checks={checks} />
          ) : (
            <ApplyForm
              postingId={posting.id}
              orgName={posting.organisations?.name ?? ""}
              isMinor={profile?.isMinor ?? false}
              fields={PROFILE_FIELDS.filter((key) => values[key]).map((key) => ({ key, label: t(`jobsModule.fields.${key}`), value: [disclosedValue(t, key, values[key])].flat().join("; ") }))}
              documents={documents ?? []}
              requested={posting.requested_documents}
            />
          )}
        </div>
      </Container>
    </ToastProvider>
  );
}
