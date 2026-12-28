import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { buttonClass } from "@/components/workspace/button-class";
import { AchievementForm } from "@/features/member-profile/components/AchievementForm";
import { RecordForm } from "@/features/member-profile/components/RecordForm";
import { mayBeVisible } from "@/features/member-profile/consent";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Add to your journey | SportFo" };

export default async function NewEntryPage({ searchParams }: PageProps<"/workspace/journey/new">) {
  const { user, access, supabase } = await requireUser("/workspace/journey/new");
  const { t } = await getServerTranslations();
  const j = (key: string) => t(`profileModule.journey.${key}`);
  const isAchievement = (await searchParams).type === "achievement";
  const [{ data: athlete }, visible] = await Promise.all([
    supabase.from("athlete_profiles").select("id").eq("user_id", user.id).maybeSingle(),
    mayBeVisible(supabase, user.id, access),
  ]);
  return (
    <div className="flex max-w-3xl flex-col gap-7">
      <PageHeader back={{ href: "/workspace/journey", label: j("detailBack") }} title={j(isAchievement ? "newAchievementTitle" : "newTitle")} />
      {isAchievement && !athlete ? (
        <EmptyState icon={Trophy} title={j("athleteOnly")} action={<Link href="/athlete/register" className={buttonClass()}>{j("registerAthlete")}</Link>} />
      ) : (
        <Panel>{isAchievement ? <AchievementForm /> : <RecordForm canShow={Boolean(athlete) && visible} />}</Panel>
      )}
    </div>
  );
}
