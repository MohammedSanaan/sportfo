import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { ServiceForm } from "@/features/services/components/ServiceForm";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { isUuid } from "@/features/services/options";

export const metadata: Metadata = { title: "Edit service | SportFo" };

export default async function EditServicePage({ params }: PageProps<"/workspace/services/[id]/edit">) {
  const { id } = await params;
  const { user, supabase } = await requireUser(`/workspace/services/${id}/edit`);
  if (!isUuid(id)) notFound();
  const { data: listing, error } = await supabase.from("service_listings").select("*").eq("id", id).eq("provider_id", user.id).maybeSingle();
  if (error) throw new Error(`Loading service failed: ${error.message}`);
  if (!listing) notFound();
  if (listing.status === "in_review" || listing.status === "archived") redirect("/workspace/services");
  const { data: hours, error: hoursError } = await supabase.from("service_availability").select("*").eq("listing_id", id).order("start_time");
  // Showing an empty timetable after a failed read would wipe it on save.
  if (hoursError) throw new Error(`Loading weekly hours failed: ${hoursError.message}`);
  const { t } = await getServerTranslations();
  const mondayFirst = (day: number) => (day + 6) % 7;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("servicesModule.form.edit")} back={{ href: "/workspace/services", label: t("servicesModule.workspace.title") }} />
      <ServiceForm listing={listing} availability={hours.toSorted((a, b) => mondayFirst(a.weekday) - mondayFirst(b.weekday)).map((row) => ({ weekday: row.weekday, start: row.start_time.slice(0, 5), end: row.end_time.slice(0, 5) }))} />
    </div>
  );
}
