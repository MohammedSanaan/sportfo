import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { EntryForm } from "@/features/calendar/components/EntryForm";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { todayInIndia } from "@/lib/format-date";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: `${t("calendarModule.form.newTitle")} | SportFo` };
}

export default async function NewEntryPage({ searchParams }: PageProps<"/workspace/calendar/new">) {
  await requireUser("/workspace/calendar/new");
  const [{ t }, { date }] = await Promise.all([getServerTranslations(), searchParams]);
  const day = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayInIndia();
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={t("calendarModule.form.newTitle")} back={{ href: `/workspace/calendar?month=${day.slice(0, 7)}`, label: t("calendarModule.title") }} />
      <Panel><EntryForm entry={{ title: "", sourceType: "training", allDay: false, starts: `${day}T09:00`, ends: "", location: "", notes: "" }} /></Panel>
    </div>
  );
}
