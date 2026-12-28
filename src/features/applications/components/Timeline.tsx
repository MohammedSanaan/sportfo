import { getServerTranslations } from "@/i18n/server";
import { formatDateTime } from "@/lib/format-date";
import type { Tables } from "@/types/supabase";

export async function Timeline({ events }: { events: Tables<"application_events">[] }) {
  const { t, locale } = await getServerTranslations();
  return (
    <ol className="flex flex-col">
      {events.map((event, index) => (
        <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
          {index < events.length - 1 && <span aria-hidden className="absolute top-4 bottom-0 left-[5px] w-px bg-border-strong" />}
          <span aria-hidden className={`mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${index === events.length - 1 ? "bg-brand-600" : "border-2 border-border-strong bg-surface"}`} />
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-ink-900">{t(`jobsModule.applications.event.${event.to_status}`)}</p>
            <p className="mt-0.5 text-ink-500">{formatDateTime(event.created_at, locale)}</p>
            {event.interview_at && <p className="mt-1 text-ink-700">{t("jobsModule.applications.interview", { date: formatDateTime(event.interview_at, locale) })}</p>}
            {event.note && <p className="mt-1.5 max-w-prose leading-relaxed break-words whitespace-pre-line text-ink-700">{event.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
