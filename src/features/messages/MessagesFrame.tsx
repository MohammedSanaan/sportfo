"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSelectedLayoutSegments } from "next/navigation";
import { MessageCircle, SquarePen } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/client";
import { INBOX_PAGE, loadInbox, type Conversation } from "./data";
import { formatStamp } from "./format-time";
import { useVisibleInterval } from "./use-visible-interval";

interface MessagesFrameProps {
  meId: string;
  /** The newest page, refreshed by the server; older pages load on request. */
  conversations: Conversation[];
  failed: boolean;
  children: ReactNode;
}

// Two panes from lg up. On a phone the list and the open conversation are
// separate screens, and the conversation fills the space above the tab bar.
export function MessagesFrame({ meId, conversations, failed, children }: MessagesFrameProps) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [segment] = useSelectedLayoutSegments();
  const [older, setOlder] = useState<Conversation[]>([]);
  const [hasMore, setHasMore] = useState(conversations.length === INBOX_PAGE);
  const [isLoading, startLoading] = useTransition();
  const isIndex = !segment;
  const Heading = isIndex ? "h1" : "h2";

  useVisibleInterval(() => router.refresh(), 20_000);

  const newest = new Set(conversations.map((c) => c.id));
  const items = [...conversations, ...older.filter((c) => !newest.has(c.id))];

  const showOlder = () =>
    startLoading(async () => {
      const page = await loadInbox(createClient(), meId, { before: items.at(-1)?.lastMessageAt });
      if (page.error) return;
      setOlder((current) => [...current, ...page.items]);
      setHasMore(page.items.length === INBOX_PAGE);
    });

  return (
    <div className={cn(
      "-mx-4 -mt-7 bg-surface sm:-mx-6 lg:mx-0 lg:mt-0 lg:-mb-10 lg:grid lg:h-[calc(100dvh-7.5rem)] lg:grid-cols-[20rem_minmax(0,1fr)] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border-default",
      isIndex ? "min-h-[calc(100dvh-7.5rem)]" : "h-[calc(100dvh-7.5rem-1px-env(safe-area-inset-bottom))]",
      "-mb-28",
    )}>
      <section aria-label={t("messagesModule.inboxLabel")} className={cn("min-h-0 flex-col lg:flex lg:border-r lg:border-border-default", isIndex ? "flex" : "hidden")}>
        <div className="flex items-center justify-between gap-3 px-4 pt-5 pb-3 sm:px-6 lg:px-5">
          <Heading className="text-2xl font-bold tracking-tight text-ink-900 lg:text-xl">{t("messagesModule.title")}</Heading>
          <Link href="/workspace/messages/new" className={buttonClass("quiet", "-mr-2 px-3!")}>
            <SquarePen aria-hidden className="h-4 w-4" />
            {t("messagesModule.newMessage")}
          </Link>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
          {failed && <p role="alert" className="mx-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("messagesModule.loadFailed")}</p>}
          {!failed && items.length === 0 && (
            <div className="px-6 py-14 text-center lg:py-10">
              <MessageCircle aria-hidden strokeWidth={1.6} className="mx-auto h-7 w-7 text-ink-400" />
              <p className="mt-3 text-base font-semibold text-ink-900">{t("messagesModule.emptyTitle")}</p>
              <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-ink-500">{t("messagesModule.emptyDescription")}</p>
            </div>
          )}
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <InboxRow item={item} meId={meId} active={segment === item.id} locale={locale} t={t} />
              </li>
            ))}
          </ul>
          {hasMore && items.length > 0 && (
            <button type="button" onClick={showOlder} disabled={isLoading} className={buttonClass("quiet", "mx-auto my-3 flex")}>
              {t("messagesModule.showOlder")}
            </button>
          )}
        </div>
        <Link href="/workspace/messages/blocked" className="flex min-h-12 items-center border-t border-border-default px-4 text-sm font-medium text-ink-500 hover:text-brand-700 sm:px-6 lg:px-5">
          {t("messagesModule.blocked.link")}
        </Link>
      </section>
      <div className={cn("min-h-0 min-w-0 flex-col lg:flex", isIndex ? "hidden" : "flex h-full")}>{children}</div>
    </div>
  );
}

function InboxRow({ item, meId, active, locale, t }: {
  item: Conversation; meId: string; active: boolean; locale: string; t: ReturnType<typeof useTranslation>["t"];
}) {
  const name = item.people.length > 1
    ? t("messagesModule.betweenPeople", { a: item.people[0].name, b: item.people[1].name })
    : (item.people[0]?.name ?? "");
  const text = item.lastDeleted ? t("messagesModule.deletedPreview")
    : item.lastBody || (item.lastAttachment ? t("messagesModule.attachmentPreview") : t("messagesModule.noMessages"));
  const unread = item.unread > 0 && !active;
  return (
    <Link
      href={`/workspace/messages/${item.id}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex gap-3 px-4 py-3.5 transition-colors sm:px-6 lg:px-5",
        "focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none focus-visible:ring-inset",
        active ? "bg-brand-50" : "hover:bg-surface-muted",
      )}
    >
      <AthleteAvatar fullName={item.people[0]?.name ?? null} photoUrl={item.people[0]?.photoUrl} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className={cn("truncate text-sm text-ink-900", unread ? "font-bold" : "font-semibold")}>{name}</span>
          <span suppressHydrationWarning className="shrink-0 text-xs text-ink-500 tabular-nums">{formatStamp(item.lastMessageAt, locale, t)}</span>
        </span>
        <span className="block truncate text-xs text-ink-500">{item.contextType === "guardian" ? t("messagesModule.family") : item.title}</span>
        <span className="mt-0.5 flex items-center justify-between gap-3">
          <span className={cn("truncate text-sm", unread ? "font-semibold text-ink-900" : "text-ink-500", item.lastDeleted && "italic")}>
            {item.lastSenderId === meId && !item.lastDeleted && `${t("messagesModule.you")}: `}{text}
          </span>
          {unread && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white tabular-nums">
              <span aria-hidden>{item.unread > 99 ? "99+" : item.unread}</span>
              <span className="sr-only">{t("messagesModule.unreadCount", { count: item.unread })}</span>
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
