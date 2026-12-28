import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { deleteEntryAction } from "@/features/member-profile/actions";
import { AchievementForm } from "@/features/member-profile/components/AchievementForm";
import { ActionButton } from "@/features/member-profile/components/ActionButton";
import { RecordForm } from "@/features/member-profile/components/RecordForm";
import { VerifyForm } from "@/features/member-profile/components/VerifyForm";
import { mayBeVisible } from "@/features/member-profile/consent";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Journey entry | SportFo" };

const OPEN = ["submitted", "under_review", "clarification"];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function EntryPage({ params }: PageProps<"/workspace/journey/[type]/[id]">) {
  const { type, id } = await params;
  if ((type !== "record" && type !== "achievement") || !UUID.test(id)) notFound();
  const { user, access, supabase } = await requireUser(`/workspace/journey/${type}/${id}`);
  const { t, locale } = await getServerTranslations();
  const j = (key: string) => t(`profileModule.journey.${key}`);
  const v = (key: string, vars?: Record<string, string>) => t(`profileModule.verify.${key}`, vars);

  // The guardian policy also lets a parent read a child's record, so the
  // owner filter is what keeps this an "edit your own" page.
  const record = type === "record" ? (await supabase.from("sporting_records").select("*").eq("id", id).eq("user_id", user.id).maybeSingle()).data : null;
  const achievement = type === "achievement" ? (await supabase.from("athlete_achievements").select("*").eq("id", id).maybeSingle()).data : null;
  const entry = record ?? achievement;
  if (!entry) notFound();

  const [requests, documents, athlete, visible] = await Promise.all([
    supabase.from("verification_requests").select("status, decision_reason, decided_at").eq("requester_id", user.id)
      .eq("subject_type", type === "record" ? "sporting_record" : "achievement").eq("subject_id", id).order("created_at", { ascending: false }).limit(1),
    supabase.from("member_documents").select("id, title, category").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("athlete_profiles").select("id").eq("user_id", user.id).maybeSingle(),
    mayBeVisible(supabase, user.id, access),
  ]);
  const request = requests.data?.[0];
  const isOpen = Boolean(request && OPEN.includes(request.status));
  const isVerified = entry.verification_status === "verified";
  const isInjury = record?.kind === "injury";
  const hasCertificate = Boolean(achievement?.document_path);
  const canAsk = !isOpen && !isVerified && !isInjury;
  const status = isVerified ? "verified" : request && request.status !== "withdrawn" ? request.status : "unverified";
  const intro = isInjury ? v("injury")
    : isVerified ? (request?.status === "verified" && request.decided_at ? v("verifiedIntro", { date: formatDate(request.decided_at, locale) }) : v("verifiedIntroNoDate"))
    : isOpen ? v(request?.status === "clarification" ? "clarificationIntro" : "openIntro")
    : v("intro");

  return (
    <>
      <PageHeader back={{ href: "/workspace/journey", label: j("detailBack") }} title={entry.title || j("kinds.achievement")} description={j(`kinds.${record?.kind ?? "achievement"}`)} />
      <div className="grid items-start gap-7 xl:grid-cols-[1fr_22rem]">
        <Panel title={j("editTitle")}>
          {(isVerified || isOpen) && <p className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">{j(isVerified ? "editWarnVerified" : "editWarnOpen")}</p>}
          {record ? <RecordForm key={record.updated_at} record={record} canShow={Boolean(athlete.data) && visible} /> : achievement && <AchievementForm key={achievement.updated_at} achievement={achievement} />}
        </Panel>
        <div className="flex flex-col gap-7">
          <Panel title={v("title")} action={!isInjury && <StatusPill status={status} label={t(`workspace.status.${status}`)} />}>
            <p className="text-sm leading-relaxed text-ink-600">{intro}</p>
            {!isVerified && request?.decision_reason && request.status !== "withdrawn" && (
              <p className="mt-3 text-sm leading-relaxed break-words text-ink-800">{v("lastReason", { reason: request.decision_reason })}</p>
            )}
            {isOpen && <Link href="/workspace/verification" className={buttonClass("secondary", "mt-5")}>{v("viewRequest")}</Link>}
            {canAsk && (documents.data?.length || hasCertificate
              ? <div className="mt-5"><VerifyForm type={type} id={id} documents={documents.data ?? []} hasCertificate={hasCertificate} /></div>
              : (
                <div className="mt-4 flex flex-col items-start gap-4">
                  <p className="text-sm leading-relaxed text-ink-600">{v("noDocuments")}</p>
                  <Link href="/workspace/vault" className={buttonClass("secondary")}>{v("addDocument")}</Link>
                </div>
              ))}
          </Panel>
          <Panel title={j("deleteTitle")} description={j("deleteDescription")}>
            <ActionButton action={deleteEntryAction} fields={{ type, id }} variant="danger" confirm={j("deleteConfirm")}>{t("profileModule.delete")}</ActionButton>
          </Panel>
        </div>
      </div>
    </>
  );
}
