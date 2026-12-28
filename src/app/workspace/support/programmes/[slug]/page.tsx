import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { ReportButton } from "@/components/workspace/ReportButton";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { ApplyDialog } from "@/features/support/components/ApplyDialog";
import { MatchReasons, type MatchReason } from "@/features/support/components/MatchReasons";
import { ProgrammeDetails } from "@/features/support/components/ProgrammeDetails";
import { getChildren } from "@/features/support/people";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";

export const metadata: Metadata = { title: "Support programme | SportFo" };

export default async function ProgrammePage({ params, searchParams }: PageProps<"/workspace/support/programmes/[slug]">) {
  const { slug } = await params;
  const { user, access, supabase } = await requireUser(`/workspace/support/programmes/${slug}`);
  const { data: programme, error } = await supabase.from("support_programmes").select("*, organisations!inner(name, slug, is_public)").eq("slug", slug).maybeSingle();
  if (error) throw new Error(`Loading programme failed: ${error.message}`);
  if (!programme) notFound();
  const { t, locale } = await getServerTranslations();
  const children = await getChildren(supabase, user.id);
  const requested = (await searchParams).for;
  const child = children.find((item) => item.userId === requested);
  const applicantId = child?.userId ?? user.id;
  const isOpen = programme.status === "published" && programme.deadline >= todayInIndia();
  const isTeam = access.organisations.some((org) => org.id === programme.org_id);

  const [matches, needs, existing] = await Promise.all([
    supabase.rpc("support_matches", { p_for: child?.userId }),
    supabase.rpc("my_support_needs", { p_for: child?.userId }),
    supabase.from("support_applications").select("id").eq("programme_id", programme.id).eq("applicant_id", applicantId).not("status", "in", "(declined,withdrawn,cancelled)").maybeSingle(),
  ]);
  for (const result of [matches, needs, existing]) if (result.error) console.error("Loading programme details failed:", result.error);
  const reasons = (matches.data?.find((row) => row.programme_id === programme.id)?.reasons ?? []) as unknown as MatchReason[];
  // The need can be described while applying, so only the rest can rule someone out here.
  const isRuledOut = reasons.some((reason) => reason.met === false && reason.criterion !== "need");

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={programme.title} back={{ href: "/workspace/support", label: t("supportModule.page.title") }}
        actions={programme.status !== "published" && <StatusPill status={programme.status} label={t(`workspace.status.${programme.status}`)} />} />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:gap-8">
        <aside className="flex flex-col gap-5 rounded-2xl border border-border-default bg-surface p-5 lg:sticky lg:top-6 lg:order-2">
          <div>
            <p className="text-sm text-ink-500">{t("supportModule.detail.by")}</p>
            {programme.organisations.is_public
              ? <Link href={`/organisations/${programme.organisations.slug}`} className="font-semibold text-ink-900 hover:text-brand-700">{programme.organisations.name}</Link>
              : <p className="font-semibold text-ink-900">{programme.organisations.name}</p>}
          </div>
          <p className="text-sm text-ink-600">{t("supportModule.page.upTo", { amount: formatInr(programme.per_person_cap_inr) })}<br />{t("supportModule.page.applyBy", { date: formatDate(programme.deadline, locale) })}</p>
          {isTeam ? <p className="text-sm text-ink-600">{t("supportModule.detail.team")}</p> : !isOpen ? <p className="text-sm text-ink-600">{t("supportModule.detail.closed")}</p> : (
            <>
              {children.length > 0 && (
                <p className="text-sm text-ink-600">
                  {child ? t("supportModule.detail.applyingFor", { name: child.displayName }) : t("supportModule.detail.applyingSelf")}{" "}
                  {child ? <Link className="font-medium text-brand-700 hover:underline" href={`/workspace/support/programmes/${slug}`}>{t("supportModule.detail.switchSelf")}</Link>
                    : children.map((item) => <Link key={item.userId} className="mr-2 font-medium text-brand-700 hover:underline" href={`/workspace/support/programmes/${slug}?for=${item.userId}`}>{t("supportModule.detail.switchTo", { name: item.displayName })}</Link>)}
                </p>
              )}
              {reasons.length > 0 && <div><h2 className="mb-2 text-sm font-semibold text-ink-900">{t("supportModule.detail.fit")}</h2><MatchReasons reasons={reasons} /></div>}
              {existing.data ? <Link href={`/workspace/support/applications/${existing.data.id}`} className={buttonClass("secondary")}>{t("supportModule.detail.viewApplication")}</Link>
                : isRuledOut ? <p className="rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-600">{t("supportModule.detail.ruledOut")}</p>
                : <ApplyDialog key={applicantId} programmeId={programme.id} sponsor={programme.organisations.name} categories={programme.need_categories} needs={needs.data ?? []} forId={child?.userId} forName={child?.displayName} />}
            </>
          )}
        </aside>
        <div className="flex min-w-0 flex-col gap-6 lg:order-1">
          <ProgrammeDetails programme={programme} />
          {!isTeam && <div><ReportButton entityType="support_programme" entityId={programme.id} /></div>}
        </div>
      </div>
    </div>
  );
}
