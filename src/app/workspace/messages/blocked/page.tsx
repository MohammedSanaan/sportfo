import type { Metadata } from "next";
import { UserX } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PaneHeader } from "@/features/messages/PaneHeader";
import { UnblockButton } from "@/features/messages/UnblockButton";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Blocked people | SportFo" };

export default async function BlockedPage() {
  const { supabase } = await requireUser("/workspace/messages/blocked");
  const { t, locale } = await getServerTranslations();
  const { data, error } = await supabase.from("member_blocks").select("blocked_id, created_at").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error(`member_blocks failed: ${error.message}`);
  const cards = await getMemberCards(supabase, data.map((row) => row.blocked_id));
  return (
    <div className="flex flex-col gap-6 overflow-y-auto p-4 sm:p-6">
      <PaneHeader title={t("messagesModule.blocked.title")} description={t("messagesModule.blocked.description")} />
      {data.length === 0 ? <EmptyState icon={UserX} title={t("messagesModule.blocked.empty")} /> : (
        <ul className="divide-y divide-border-default border-y border-border-default">
          {data.map((row) => {
            const card = cards.get(row.blocked_id);
            return (
              <li key={row.blocked_id} className="flex items-center gap-3 py-3">
                <AthleteAvatar fullName={card?.displayName ?? null} photoUrl={card?.photoUrl} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink-900">{card?.displayName}</span>
                  <span className="block text-sm text-ink-500">{t("messagesModule.blocked.since", { date: formatDate(row.created_at, locale) })}</span>
                </span>
                <UnblockButton userId={row.blocked_id} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
