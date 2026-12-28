import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { buttonClass } from "@/components/workspace/button-class";
import { DeleteEntry, EntryForm } from "@/features/calendar/components/EntryForm";
import { entryWhen, getCalendarPeople } from "@/features/calendar/entries";
import { dayOf } from "@/features/calendar/month";
import { isUuid } from "@/features/events/labels";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { isoToIndiaInput } from "@/lib/format-date";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: t("calendarModule.entry.metaTitle") };
}

export default async function CalendarEntryPage({ params }: PageProps<"/workspace/calendar/[entryId]">) {
  const { entryId } = await params;
  const { user, supabase } = await requireUser(`/workspace/calendar/${entryId}`);
  if (!isUuid(entryId)) notFound();
  const [{ t, locale }, { data: entry, error }] = await Promise.all([getServerTranslations(), supabase.from("calendar_entries").select("*").eq("id", entryId).maybeSingle()]);
  if (error) throw new Error(`Loading calendar entry failed: ${error.message}`);
  if (!entry) notFound();
  const isMine = entry.user_id === user.id;
  const isEditable = isMine && ["personal", "training"].includes(entry.source_type);
  const { person } = await getCalendarPeople(user.id, entry.user_id);
  const e = (key: string) => t(`calendarModule.entry.${key}`);
  const facts = [
    [e("when"), entryWhen(entry, t("calendarModule.allDay"), locale)],
    [e("where"), entry.location],
    [e("who"), isMine ? null : person.name],
    [e("notes"), entry.notes],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={entry.title}
        description={t(`calendarModule.types.${entry.source_type}`)}
        back={{ href: `/workspace/calendar?month=${dayOf(entry.starts_at).slice(0, 7)}${isMine ? "" : `&person=${entry.user_id}`}`, label: e("back") }}
      />
      <Panel>
        <dl className="flex flex-col gap-4 text-sm">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-ink-500">{label}</dt>
              <dd className="mt-0.5 font-medium break-words whitespace-pre-line text-ink-900">{value}</dd>
            </div>
          ))}
        </dl>
        {!isEditable && <p className="mt-5 text-sm text-ink-500">{e(["personal", "training"].includes(entry.source_type) ? "childManaged" : "managed")}</p>}
        <div className="mt-5 flex flex-wrap gap-2.5">
          {entry.href && <Link href={entry.href} className={buttonClass("primary")}>{e("open")}</Link>}
          <a href={`/workspace/calendar/export?entry=${entry.id}`} download className={buttonClass("secondary")}>{e("downloadOne")}</a>
          {isEditable && <DeleteEntry entryId={entry.id} />}
        </div>
      </Panel>
      {isEditable && (
        <Panel title={e("edit")}>
          <EntryForm entry={{
            id: entry.id, title: entry.title, sourceType: entry.source_type, allDay: entry.all_day, starts: isoToIndiaInput(entry.starts_at),
            ends: isoToIndiaInput(entry.ends_at), location: entry.location ?? "", notes: entry.notes ?? "",
          }} />
        </Panel>
      )}
    </div>
  );
}
