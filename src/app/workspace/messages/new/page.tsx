import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, Users } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { FirstMessageForm } from "@/features/messages/FirstMessageForm";
import { isUuid } from "@/features/messages/is-uuid";
import { PaneHeader } from "@/features/messages/PaneHeader";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";

export const metadata: Metadata = { title: "New message | SportFo" };

const PANE = "flex flex-col gap-6 overflow-y-auto p-4 sm:p-6";
const single = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

// Other modules link here as ?to=<member>&type=<context>&id=<context id>.
// Visiting never creates anything: an existing conversation opens, and a
// new one starts only when its first message is sent.
export default async function NewMessagePage({ searchParams }: PageProps<"/workspace/messages/new">) {
  const query = await searchParams;
  const to = single(query.to);
  const type = single(query.type);
  const contextId = single(query.id);
  const params = new URLSearchParams(Object.entries({ to, type, id: contextId }).filter((entry): entry is [string, string] => Boolean(entry[1])));
  const { user, access, supabase } = await requireUser(`/workspace/messages/new${params.size > 0 ? `?${params}` : ""}`);
  const { t } = await getServerTranslations();

  if (to) {
    const peer = isUuid(to) ? to.toLowerCase() : null;
    if (peer) {
      const [low, high] = [user.id, peer].sort();
      let existing = supabase.from("conversations").select("id").eq("member_low", low).eq("member_high", high);
      if (type && isUuid(contextId)) existing = existing.eq("context_type", type).eq("context_id", contextId);
      const { data } = await existing.order("last_message_at", { ascending: false }).limit(1);
      if (data?.[0]) redirect(`/workspace/messages/${data[0].id}`);
    }
    const contacts = peer ? await supabase.rpc("get_message_contacts", { p_peer: peer }) : null;
    if (contacts?.error) throw new Error(`get_message_contacts failed: ${contacts.error.message}`);
    const contact = contacts?.data?.find((c) => !type || (c.context_type === type && c.context_id === contextId));
    const card = contact ? (await getMemberCards(supabase, [peer])).get(peer!) : undefined;

    if (!contact || !card || contact.blocked_reason) {
      const needsMine = contact?.blocked_reason && access.is_minor;
      const reason = !contact?.blocked_reason ? "notAllowed" : needsMine ? "consentMine" : "consentTheirs";
      return (
        <div className={PANE}>
          <PaneHeader title={t("messagesModule.contact.title")} />
          <EmptyState
            icon={ShieldCheck}
            title={t("messagesModule.contact.notAllowedTitle")}
            description={t(`messagesModule.contact.${reason}`)}
            action={needsMine
              ? <Link href="/workspace/guardian" className={buttonClass()}>{t("messagesModule.contact.consentLink")}</Link>
              : <Link href="/workspace/messages" className={buttonClass("secondary")}>{t("messagesModule.back")}</Link>}
          />
        </div>
      );
    }
    const isFamily = contact.context_type === "guardian";
    return (
      <div className={PANE}>
        <PaneHeader title={t("messagesModule.contact.write", { name: card.displayName })} description={isFamily ? undefined : t("messagesModule.contact.about", { title: contact.title })} />
        {!isFamily && (access.is_minor || card.isJunior) && (
          <p className="flex items-start gap-2.5 rounded-xl bg-surface-muted px-4 py-3 text-sm leading-relaxed text-ink-600">
            <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            {t(`messagesModule.contact.${access.is_minor ? "ownNotice" : "juniorNotice"}`)}
          </p>
        )}
        <FirstMessageForm to={peer!} type={contact.context_type} id={contact.context_id} messageId={crypto.randomUUID()} />
      </div>
    );
  }

  const { data: contacts, error } = await supabase.rpc("get_message_contacts", {});
  if (error) throw new Error(`get_message_contacts failed: ${error.message}`);
  const cards = await getMemberCards(supabase, contacts.map((c) => c.user_id));
  return (
    <div className={PANE}>
      <PaneHeader title={t("messagesModule.contact.title")} description={t("messagesModule.contact.description")} />
      {contacts.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t("messagesModule.contact.emptyTitle")}
          description={t("messagesModule.contact.emptyDescription")}
          action={<Link href="/opportunities" className={buttonClass()}>{t("messagesModule.contact.explore")}</Link>}
        />
      ) : (
        <ul className="divide-y divide-border-default border-y border-border-default">
          {contacts.map((contact) => {
            const card = cards.get(contact.user_id);
            return (
              <li key={`${contact.user_id}-${contact.context_type}-${contact.context_id}`}>
                <Link
                  href={`/workspace/messages/new?to=${contact.user_id}&type=${contact.context_type}&id=${contact.context_id}`}
                  className="flex min-h-16 items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-surface-muted"
                >
                  <AthleteAvatar fullName={card?.displayName ?? null} photoUrl={card?.photoUrl} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink-900">{card?.displayName}</span>
                    <span className="block truncate text-sm text-ink-500">{contact.context_type === "guardian" ? t("messagesModule.family") : contact.title}</span>
                  </span>
                  {contact.blocked_reason && <span className="max-w-32 text-right text-xs text-ink-500">{t("messagesModule.contact.needsConsent")}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
