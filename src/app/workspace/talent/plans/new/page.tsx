import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { PlanForm } from "@/features/talent/components/PlanForms";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "New development plan | SportFo" };

export default async function NewPlanPage({ searchParams }: PageProps<"/workspace/talent/plans/new">) {
  const { supabase } = await requireUser("/workspace/talent/plans");
  const { m } = await getTalentStrings();
  const { entry: entryId } = await searchParams;
  if (typeof entryId !== "string" || !/^[0-9a-f-]{36}$/i.test(entryId)) notFound();
  const { data: entry } = await supabase.from("talent_pipeline_entries").select("id, athlete_user_id, organisations(slug)").eq("id", entryId).maybeSingle();
  if (!entry) notFound();
  const name = (await getMemberCards(supabase, [entry.athlete_user_id])).get(entry.athlete_user_id)?.displayName ?? m("person");
  const back = entry.organisations ? `/workspace/organisations/${entry.organisations.slug}/talent/${entry.id}` : `/workspace/talent/pipeline/${entry.id}`;
  return (
    <>
      <PageHeader title={m("plan.newFor", { name })} description={m("plan.newHint")} back={{ href: back, label: name }} />
      <Panel className="max-w-3xl"><PlanForm entryId={entry.id} today={todayInIndia()} /></Panel>
    </>
  );
}
