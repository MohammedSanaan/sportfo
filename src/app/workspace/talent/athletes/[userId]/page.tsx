import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EyeOff } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { buttonClass } from "@/components/workspace/button-class";
import { AddToPipeline } from "@/features/talent/components/PipelineForms";
import { ProfileView } from "@/features/talent/components/ProfileView";
import { PURPOSES, oneOf } from "@/features/talent/constants";
import type { TalentProfile } from "@/features/talent/data";
import { getTalentStrings } from "@/features/talent/strings-server";
import { hasPlatformRole, organisationsWithRole, requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";

export const metadata: Metadata = { title: "Athlete review | SportFo" };

export default async function AthleteReviewPage({ params, searchParams }: PageProps<"/workspace/talent/athletes/[userId]">) {
  const { userId } = await params;
  const { access, supabase } = await requireUser(`/workspace/talent/athletes/${userId}`);
  if (!/^[0-9a-f-]{36}$/i.test(userId)) notFound();
  const { m, locale } = await getTalentStrings();
  const query = await searchParams;
  const purpose = oneOf(PURPOSES, query.purpose);
  const org = organisationsWithRole(access, ["owner", "admin", "recruiter", "coach"]).find((item) => item.slug === query.as);
  const back = { href: purpose ? `/workspace/talent?${new URLSearchParams({ purpose, as: org?.slug ?? "me" })}` : "/workspace/talent", label: m("search.title") };

  if (!purpose) {
    return (
      <>
        <PageHeader title={m("profile.whyTitle")} description={m("profile.whyHint")} back={back} />
        <Panel className="max-w-xl">
          <form method="get" className="flex flex-col gap-5">
            {org && <input type="hidden" name="as" value={org.slug} />}
            <Select id="view-purpose" name="purpose" required defaultValue="" label={m("search.purpose")} placeholder={m("search.choosePurpose")} options={PURPOSES.map((value) => ({ value, label: m(`purposes.${value}`) }))} />
            <button type="submit" className={buttonClass("primary", "self-start")}>{m("profile.view")}</button>
          </form>
        </Panel>
      </>
    );
  }

  const { data, error } = await supabase.rpc("get_talent_profile", { p_athlete: userId, p_purpose: purpose, p_org: org?.id });
  if (error) {
    if (error.code !== "42501") console.error("get_talent_profile failed:", error);
    return (
      <>
        <PageHeader title={m("profile.title")} back={back} />
        <EmptyState icon={EyeOff} title={m("profile.closed")} description={error.code === "42501" ? error.message : m("errors.load")} />
      </>
    );
  }
  const profile = data as unknown as TalentProfile;
  const canAdd = org ? org.verification_status === "verified" && org.role !== "coach" : hasPlatformRole(access, "scout");
  let entryQuery = supabase.from("talent_pipeline_entries").select("id").eq("athlete_user_id", userId).neq("stage", "outcome").limit(1);
  entryQuery = org ? entryQuery.eq("org_id", org.id) : entryQuery.is("org_id", null);
  const [people, entry] = await Promise.all([getMemberCards(supabase, [userId, ...profile.assessments.map((item) => item.assessor_id)]), entryQuery.maybeSingle()]);
  const base = org ? `/workspace/organisations/${org.slug}/talent` : "/workspace/talent/pipeline";
  return (
    <>
      <PageHeader title={people.get(userId)?.displayName ?? m("person")} description={m("profile.viewedFor", { purpose: m(`purposes.${purpose}`), as: org?.name ?? m("search.asMe") })} back={back}
        actions={<>
          <ReportButton entityType="member" entityId={userId} />
          {entry.data ? <Link href={`${base}/${entry.data.id}`} className={buttonClass()}>{m("pipeline.openEntry")}</Link>
            : canAdd && <AddToPipeline athleteId={userId} purpose={purpose} orgId={org?.id} orgSlug={org?.slug} />}
        </>} />
      <div className="max-w-4xl"><ProfileView profile={profile} people={people} m={m} locale={locale} /></div>
    </>
  );
}
