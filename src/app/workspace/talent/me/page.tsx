import type { Metadata } from "next";
import Link from "next/link";
import { UserRoundSearch } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { DiscoveryForm } from "@/features/talent/components/DiscoveryForm";
import { AthleteTabs } from "@/features/talent/components/Tabs";
import { loadTalentPeople } from "@/features/talent/data";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";

export const metadata: Metadata = { title: "Talent discovery | SportFo" };

const DEFAULTS = { is_discoverable: false, availability: [], available_from: null, note: null, show_results: true, show_assessments: false, show_videos: false };

export default async function DiscoveryPage() {
  const { user, access, supabase } = await requireUser("/workspace/talent/me");
  const { m } = await getTalentStrings();
  const ids = await loadTalentPeople(supabase, user.id, access);
  const [people, settings, consents] = await Promise.all([
    getMemberCards(supabase, ids),
    supabase.from("talent_discovery_settings").select("*").in("user_id", ids),
    supabase.from("guardian_consents").select("child_user_id, purpose").in("child_user_id", ids).eq("status", "granted"),
  ]);
  for (const { error } of [settings, consents]) if (error) console.error("load discovery failed:", error);
  const consented = (id: string, purpose: string) => !people.get(id)?.isJunior || (consents.data ?? []).some((consent) => consent.child_user_id === id && consent.purpose === purpose);
  return (
    <>
      <PageHeader title={m("me.title")} description={m("me.description")} />
      <AthleteTabs active="discovery" m={m} />
      {settings.error ? <p role="alert" className="text-sm text-red-700">{m("errors.load")}</p> : !ids.length ? <EmptyState icon={UserRoundSearch} title={m("me.notAthlete")} description={m("me.notAthleteHint")} /> : (
        <div className="flex max-w-3xl flex-col gap-6">
          {ids.map((id) => {
            const canOpen = consented(id, "scout_discovery");
            return (
              <Panel key={id} title={id === user.id ? undefined : people.get(id)?.displayName}>
                {!canOpen && (
                  <p role="status" className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">{m(id === user.id ? "me.needsGuardian" : "me.giveConsent")} {id !== user.id && <Link href="/workspace/guardian" className="font-semibold underline">{m("me.openConsent")}</Link>}</p>
                )}
                <DiscoveryForm userId={id} canOpen={canOpen} canShowVideos={consented(id, "media")} settings={settings.data?.find((row) => row.user_id === id) ?? DEFAULTS} />
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}
