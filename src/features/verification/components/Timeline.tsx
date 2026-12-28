import { getServerTranslations } from "@/i18n/server";
import { formatDateTime } from "@/lib/format-date";
import { eventLabelKey } from "../claims";

export interface TimelineEvent { id: number; from_status: string | null; to_status: string; note: string | null; created_at: string; actor?: string | null }

export async function Timeline({ events }: { events: TimelineEvent[] }) {
  const { t, locale } = await getServerTranslations();
  return (
    <ol className="flex flex-col">
      {events.map((event, index) => (
        <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
          {index < events.length - 1 && <span aria-hidden className="absolute top-4 bottom-0 left-[5px] w-px bg-border-default" />}
          <span aria-hidden className={`mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ring-4 ring-surface ${index === events.length - 1 ? "bg-brand-600" : "bg-border-strong"}`} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-900">{t(eventLabelKey(event.from_status, event.to_status))}</p>
            <p className="mt-0.5 text-xs text-ink-500">
              <time dateTime={event.created_at}>{formatDateTime(event.created_at, locale)}</time>
              {event.actor && <> · {event.actor}</>}
            </p>
            {event.note && <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{event.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
