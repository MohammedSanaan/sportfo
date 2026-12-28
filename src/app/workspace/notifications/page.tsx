import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { TabLinks } from "@/components/workspace/TabLinks";
import { Select } from "@/components/ui/Select";
import { formatDay, formatTime } from "@/features/messages/format-time";
import { groupByDay } from "@/features/messages/thread-model";
import { openNotificationAction } from "@/features/notifications/actions";
import { NOTIFICATION_CATEGORIES } from "@/features/notifications/categories";
import { MarkReadButton } from "@/features/notifications/MarkReadButton";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Notifications | SportFo" };

const PAGE_SIZE = 20;
const PATH = "/workspace/notifications";

function hrefFor(filters: { show?: string; category?: string; before?: string }) {
  const params = new URLSearchParams(Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])));
  return params.size > 0 ? `${PATH}?${params}` : PATH;
}

export default async function NotificationsPage({ searchParams }: PageProps<"/workspace/notifications">) {
  const query = await searchParams;
  const { user, access, supabase } = await requireUser(PATH);
  const { t, locale } = await getServerTranslations();
  const unreadOnly = query.show === "unread";
  const show = unreadOnly ? "unread" : undefined;
  const category = NOTIFICATION_CATEGORIES.find((c) => c === query.category);
  const before = typeof query.before === "string" && !Number.isNaN(Date.parse(query.before)) ? query.before : undefined;

  let request = supabase.from("notifications").select("id, category, title, body, href, read_at, created_at").eq("user_id", user.id);
  if (unreadOnly) request = request.is("read_at", null);
  if (category) request = request.eq("category", category);
  if (before) request = request.lt("created_at", before);
  const { data, error } = await request.order("created_at", { ascending: false }).limit(PAGE_SIZE + 1);
  if (error) console.error("notifications failed:", error);
  const items = (data ?? []).slice(0, PAGE_SIZE).map((row) => ({ ...row, createdAt: row.created_at }));
  const hasMore = (data?.length ?? 0) > PAGE_SIZE;
  const filtered = unreadOnly || Boolean(category);

  return (
    <>
      <PageHeader
        title={t("messagesModule.notifications.title")}
        actions={
          <>
            {access.unread_notifications > 0 && <MarkReadButton />}
            <Link href={`${PATH}/preferences`} className={buttonClass("secondary")}>{t("messagesModule.notifications.preferences")}</Link>
          </>
        }
      />
      <TabLinks
        label={t("messagesModule.notifications.filterLabel")}
        tabs={[
          { href: hrefFor({ category }), label: t("messagesModule.notifications.all"), active: !unreadOnly },
          { href: hrefFor({ category, show: "unread" }), label: t("messagesModule.notifications.unread"), active: unreadOnly, count: access.unread_notifications },
        ]}
      />
      <form action={PATH} className="flex flex-wrap items-end gap-2.5">
        {show && <input type="hidden" name="show" value={show} />}
        <div className="w-full sm:w-64">
          <Select
            id="category"
            name="category"
            key={category ?? "any"}
            defaultValue={category ?? "any"}
            label={t("messagesModule.notifications.category")}
            options={[
              { value: "any", label: t("messagesModule.notifications.anyCategory") },
              ...NOTIFICATION_CATEGORIES.map((value) => ({ value, label: t(`messagesModule.notifications.categories.${value}`) })),
            ]}
          />
        </div>
        <button type="submit" className={buttonClass("secondary", "h-12")}>{t("workspace.filter")}</button>
        {category && <Link href={hrefFor({ show })} className={buttonClass("quiet", "h-12")}>{t("workspace.clearFilters")}</Link>}
      </form>

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("messagesModule.notifications.loadFailed")}</p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t(`messagesModule.notifications.${filtered ? "emptyFiltered" : "emptyTitle"}`)}
          description={filtered ? undefined : t("messagesModule.notifications.emptyDescription")}
          action={filtered ? <Link href={PATH} className={buttonClass("secondary")}>{t("workspace.clearFilters")}</Link> : undefined}
        />
      ) : (
        <div className="flex max-w-3xl flex-col gap-7">
          {groupByDay(items).map((group) => (
            <section key={group.day} aria-labelledby={`day-${group.day}`}>
              <h2 id={`day-${group.day}`} className="mb-2.5 text-sm font-semibold text-ink-500">{formatDay(group.day, locale, t)}</h2>
              <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
                {group.items.map((item) => (
                  <li key={item.id} className="flex items-center pr-2">
                    <form action={openNotificationAction} className="min-w-0 flex-1">
                      <input type="hidden" name="id" value={item.id} />
                      <button type="submit" className="flex w-full gap-3 px-4 py-4 text-left transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none focus-visible:ring-inset sm:px-5">
                        <span aria-hidden className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", item.read_at ? "bg-transparent" : "bg-brand-600")} />
                        <span className="min-w-0 flex-1">
                          <span className={cn("block text-[15px] break-words text-ink-900", !item.read_at && "font-semibold")}>
                            {!item.read_at && <span className="sr-only">{t("messagesModule.notifications.unread")}: </span>}
                            {item.title}
                          </span>
                          {item.body && <span className="mt-0.5 line-clamp-3 block text-sm leading-relaxed break-words text-ink-600">{item.body}</span>}
                          <span className="mt-1 block text-xs text-ink-500">
                            {t(`messagesModule.notifications.categories.${item.category}`)}, {formatTime(item.created_at, locale)}
                          </span>
                        </span>
                      </button>
                    </form>
                    {!item.read_at && <MarkReadButton id={item.id} />}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {(before || hasMore) && !error && (
        <nav aria-label={t("messagesModule.notifications.title")} className="flex gap-2.5">
          {before && <Link href={hrefFor({ show, category })} className={buttonClass("secondary")}>{t("messagesModule.notifications.newest")}</Link>}
          {hasMore && <Link href={hrefFor({ show, category, before: items.at(-1)?.created_at })} className={buttonClass("secondary")}>{t("messagesModule.notifications.older")}</Link>}
        </nav>
      )}
    </>
  );
}
