"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Ellipsis, FileText, Info, SendHorizontal, ShieldCheck, X } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass } from "@/components/workspace/button-class";
import { Dialog } from "@/components/workspace/Dialog";
import { ReportButton } from "@/components/workspace/ReportButton";
import { useToast } from "@/components/workspace/Toaster";
import { useTranslation } from "@/i18n/LocaleProvider";
import { actionError } from "@/lib/actions/result";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/client";
import { blockMemberAction } from "./actions";
import { AttachDialog, type VaultDocument } from "./AttachDialog";
import { loadInbox, loadMessages, MESSAGE_PAGE, type Conversation } from "./data";
import { formatDay, formatTime } from "./format-time";
import { groupByDay, lastSeenMessageId, mergeMessages, settlePending, type PendingMessage, type ThreadMessage } from "./thread-model";
import { useVisibleInterval } from "./use-visible-interval";

const POLL_MS = 4_000;
const MAX_LENGTH = 4000;

interface ThreadProps { meId: string; conversation: Conversation; initialMessages: ThreadMessage[]; documents: VaultDocument[] }

export function Thread({ meId, conversation: initial, initialMessages, documents }: ThreadProps) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const [supabase] = useState(createClient);
  const [conversation, setConversation] = useState(initial);
  const [messages, setMessages] = useState(initialMessages);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [hasEarlier, setHasEarlier] = useState(initialMessages.length === MESSAGE_PAGE);
  const [isStale, setIsStale] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [isLoadingEarlier, startLoadingEarlier] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);

  const others = conversation.people;
  const title = others.length > 1 ? t("messagesModule.betweenPeople", { a: others[0].name, b: others[1].name }) : (others[0]?.name ?? "");
  const nameOf = (id: string | null) => others.find((person) => person.id === id)?.name ?? "";
  const contextTitle = conversation.contextType === "guardian" ? t("messagesModule.family") : conversation.title;

  const refresh = async () => {
    const [page, inbox] = await Promise.all([loadMessages(supabase, initial.id), loadInbox(supabase, meId, { id: initial.id })]);
    setIsStale(page === null || inbox.error);
    if (!page || !inbox.items[0]) return;
    setMessages((current) => mergeMessages(current, page));
    setPending((current) => settlePending(current, page));
    setConversation(inbox.items[0]);
    if (inbox.items[0].unread === 0) return;
    const { error } = await supabase.rpc("mark_conversation_read", { p_conversation: initial.id });
    if (error) console.error("mark_conversation_read failed:", error);
    else router.refresh();
  };
  useVisibleInterval(refresh, POLL_MS);

  // Opening the conversation reads it.
  const readOnOpen = useRef(initial.unread > 0);
  useEffect(() => {
    if (!readOnOpen.current) return;
    readOnOpen.current = false;
    void supabase.rpc("mark_conversation_read", { p_conversation: initial.id }).then(({ error }) => {
      if (error) console.error("mark_conversation_read failed:", error);
      else router.refresh();
    });
  }, [supabase, initial.id, router]);

  // Follow new messages only for someone already at the bottom.
  const newestId = pending.at(-1)?.id ?? messages.at(-1)?.id;
  useLayoutEffect(() => {
    if (nearBottom.current && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [newestId]);

  const deliver = async (message: PendingMessage) => {
    const { data, error } = await supabase.rpc("send_message", {
      p_conversation: initial.id, p_message_id: message.id, p_body: message.body, p_documents: message.documents.map((d) => d.id),
    });
    if (error) {
      const failed = actionError("send_message", error).message ?? null;
      setPending((current) => current.map((m) => (m.id === message.id ? { ...m, failed } : m)));
      return;
    }
    // Show it as sent at once; the refresh brings the attachments' real ids.
    setMessages((current) => mergeMessages(current, [{ id: message.id, senderId: meId, body: message.body, isDeleted: false, createdAt: data, attachments: [] }]));
    setPending((current) => current.filter((m) => m.id !== message.id));
    await refresh();
    router.refresh();
  };

  const send = (body: string, attached: VaultDocument[]) => {
    const message: PendingMessage = { id: crypto.randomUUID(), body, documents: attached, createdAt: new Date().toISOString(), failed: null };
    nearBottom.current = true;
    setPending((current) => [...current, message]);
    void deliver(message);
  };

  const remove = async (id: string) => {
    if (!window.confirm(t("messagesModule.thread.deleteConfirm"))) return;
    const { error } = await supabase.rpc("delete_message", { p_message_id: id });
    if (error) return toast(actionError("delete_message", error).message ?? "");
    setOpenMenu(null);
    toast(t("messagesModule.thread.deletedToast"));
    await refresh();
    router.refresh();
  };

  const showEarlier = () =>
    startLoadingEarlier(async () => {
      const page = await loadMessages(supabase, initial.id, messages[0]?.createdAt);
      if (!page) return setIsStale(true);
      const element = scroller.current;
      const fromBottom = element ? element.scrollHeight - element.scrollTop : 0;
      setMessages((current) => mergeMessages(current, page));
      setHasEarlier(page.length === MESSAGE_PAGE);
      // Keep the same message under the reader's eyes.
      setTimeout(() => element && (element.scrollTop = element.scrollHeight - fromBottom));
    });

  const isMember = conversation.viewerRole === "member";
  const viewerIsJunior = isMember && conversation.hasMinor && !others.some((person) => person.isJunior);
  const notice = !isMember ? "guardian" : conversation.contextType === "guardian" || !conversation.hasMinor ? null : viewerIsJunior ? "own" : "junior";
  const reader = isMember ? conversation.readers.find((r) => r.userId === others[0]?.id) : undefined;
  const seenId = lastSeenMessageId(messages, meId, reader?.lastReadAt ?? null);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-border-default px-2 py-2.5 sm:px-4 lg:px-5">
        <Link href="/workspace/messages" aria-label={t("messagesModule.back")} className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-ink-600 hover:bg-surface-muted lg:hidden">
          <ChevronLeft aria-hidden className="h-5 w-5" />
        </Link>
        <AthleteAvatar fullName={others[0]?.name ?? null} photoUrl={others[0]?.photoUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold text-ink-900">{title}</h1>
          <p className="truncate text-xs text-ink-500">{contextTitle}</p>
        </div>
        <Details conversation={conversation} contextTitle={contextTitle} onBlocked={() => void refresh()} />
      </header>

      {notice && (
        <p className="flex items-start gap-2.5 border-b border-border-default bg-surface-muted px-4 py-2.5 text-sm text-ink-600 lg:px-5">
          <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          {t(`messagesModule.notice.${notice}`)}
        </p>
      )}

      <div
        ref={scroller}
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          nearBottom.current = scrollHeight - scrollTop - clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 [scrollbar-width:thin] lg:px-6"
      >
        {hasEarlier && (
          <button type="button" onClick={showEarlier} disabled={isLoadingEarlier} className={buttonClass("quiet", "mx-auto mb-4 flex")}>
            {t("messagesModule.thread.earlier")}
          </button>
        )}
        {messages.length === 0 && pending.length === 0 && (
          <p className="mx-auto max-w-sm py-10 text-center text-sm leading-relaxed text-ink-500">{t("messagesModule.thread.start")}</p>
        )}
        <div role="log" aria-label={t("messagesModule.thread.log", { name: title })} className="flex flex-col gap-5">
          {groupByDay(messages).map((group) => (
            <section key={group.day} className="flex flex-col gap-1.5">
              <h2 suppressHydrationWarning className="pb-1 text-center text-xs font-medium text-ink-500">{formatDay(group.day, locale, t)}</h2>
              {group.items.map((message, index) => {
                const mine = isMember ? message.senderId === meId : message.senderId === others[1]?.id;
                const startsRun = group.items[index - 1]?.senderId !== message.senderId;
                return (
                  <div key={message.id} className={cn("flex flex-col", mine ? "items-end" : "items-start", startsRun && index > 0 && "mt-2.5")}>
                    {!isMember && startsRun && <p className="mb-1 px-1 text-xs font-medium text-ink-500">{nameOf(message.senderId)}</p>}
                    <div className={cn("group flex max-w-[88%] items-center gap-1 sm:max-w-[75%]", mine && "flex-row-reverse")}>
                      <div className={cn(
                        "min-w-0 rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed",
                        message.isDeleted ? "border border-border-default text-ink-500 italic" : mine ? "bg-brand-600 text-white" : "bg-slate-100 text-ink-900",
                      )}>
                        {message.isDeleted ? <p>{t("messagesModule.thread.deleted")}</p> : message.body && <p className="break-words whitespace-pre-wrap">{message.body}</p>}
                        {message.attachments.map((attachment) => <AttachmentLink key={attachment.id} attachment={attachment} mine={mine} unavailable={t("messagesModule.thread.unavailableFile")} />)}
                        <p className={cn("mt-0.5 text-right text-xs tabular-nums", mine && !message.isDeleted ? "text-white/85" : "text-ink-500")}>{formatTime(message.createdAt, locale)}</p>
                      </div>
                      {!message.isDeleted && (
                        <button
                          type="button"
                          aria-label={t("messagesModule.thread.options")}
                          aria-expanded={openMenu === message.id}
                          onClick={() => setOpenMenu((current) => (current === message.id ? null : message.id))}
                          className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-ink-500 transition-opacity hover:bg-surface-muted focus-visible:opacity-100 aria-expanded:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100"
                        >
                          <Ellipsis aria-hidden className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    {openMenu === message.id && !message.isDeleted && (
                      message.senderId === meId
                        ? <button type="button" onClick={() => void remove(message.id)} className={buttonClass("danger", "my-1.5")}>{t("messagesModule.thread.delete")}</button>
                        : <ReportButton entityType="message" entityId={message.id} />
                    )}
                    {message.id === seenId && <p className="mt-1 px-1 text-xs text-ink-500">{t("messagesModule.thread.seen")}</p>}
                  </div>
                );
              })}
            </section>
          ))}
          {pending.map((message) => (
            <div key={message.id} className="flex flex-col items-end">
              <div className={cn("max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed text-white sm:max-w-[75%]", message.failed ? "bg-ink-500" : "bg-brand-600")}>
                {message.body && <p className="break-words whitespace-pre-wrap">{message.body}</p>}
                {message.documents.map((document) => <p key={document.id} className="flex items-center gap-2 text-sm"><FileText aria-hidden className="h-4 w-4 shrink-0" />{document.title}</p>)}
              </div>
              {message.failed ? (
                <div role="alert" className="mt-1 max-w-[88%] text-right text-sm text-red-700">
                  <p>{t("messagesModule.thread.failed")} {message.failed}</p>
                  <button type="button" className={buttonClass("quiet", "px-3!")} onClick={() => setPending((current) => current.filter((m) => m.id !== message.id))}>{t("messagesModule.thread.discard")}</button>
                  <button
                    type="button"
                    className={buttonClass("quiet", "px-3!")}
                    onClick={() => {
                      setPending((current) => current.map((m) => (m.id === message.id ? { ...m, failed: null } : m)));
                      void deliver(message);
                    }}
                  >
                    {t("messagesModule.thread.retry")}
                  </button>
                </div>
              ) : <p className="mt-1 px-1 text-xs text-ink-500">{t("messagesModule.thread.sending")}</p>}
            </div>
          ))}
        </div>
      </div>

      {isStale && <p role="status" className="bg-amber-50 px-4 py-2 text-sm text-amber-800">{t("messagesModule.thread.offline")}</p>}
      {isMember && (conversation.state === "open"
        ? <Composer documents={documents} onSend={send} />
        : <p role="status" className="border-t border-border-default bg-surface-muted px-4 py-4 text-sm text-ink-600 lg:px-5">{t(`messagesModule.notice.${conversation.state}`)}</p>)}
    </div>
  );
}

function AttachmentLink({ attachment, mine, unavailable }: { attachment: ThreadMessage["attachments"][number]; mine: boolean; unavailable: string }) {
  const content = <><FileText aria-hidden className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{attachment.title}{!attachment.available && ` (${unavailable})`}</span></>;
  const className = cn("mt-1 flex min-h-11 items-center gap-2 text-sm font-medium", mine ? "text-white" : "text-ink-800");
  if (!attachment.available) return <p className={className}>{content}</p>;
  return <a href={`/workspace/messages/files/${attachment.id}`} target="_blank" rel="noreferrer" className={cn(className, "underline underline-offset-2")}>{content}</a>;
}

function Composer({ documents, onSend }: { documents: VaultDocument[]; onSend: (body: string, documents: VaultDocument[]) => void }) {
  const { t } = useTranslation();
  const [body, setBody] = useState("");
  const [selected, setSelected] = useState<VaultDocument[]>([]);
  const canSend = (body.trim().length > 0 || selected.length > 0) && body.length <= MAX_LENGTH;

  const submit = () => {
    if (!canSend) return;
    onSend(body.trim(), selected);
    setBody("");
    setSelected([]);
  };

  return (
    <div className="border-t border-border-default px-2 py-2.5 sm:px-4">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2 px-2 pb-2">
          {selected.map((document) => (
            <li key={document.id} className="flex max-w-full items-center gap-1 rounded-xl bg-slate-100 pl-3 text-sm text-ink-800">
              <span className="truncate">{document.title}</span>
              <button type="button" aria-label={t("messagesModule.attach.remove", { title: document.title })} onClick={() => setSelected((current) => current.filter((d) => d.id !== document.id))} className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-ink-500 hover:text-ink-900">
                <X aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {body.length > MAX_LENGTH && <p role="alert" className="px-2 pb-2 text-sm text-red-700">{t("messagesModule.thread.tooLong")}</p>}
      <div className="flex items-end gap-1.5">
        {/* Remounted when the choice changes, so its checkboxes match the chips. */}
        <AttachDialog key={selected.map((d) => d.id).join()} documents={documents} selected={selected} onChange={setSelected} />
        <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="flex min-w-0 flex-1 items-end gap-1.5">
          <textarea
            aria-label={t("messagesModule.thread.compose")}
            placeholder={t("messagesModule.thread.compose")}
            rows={1}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends with a physical keyboard; on a phone it adds a line.
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || !window.matchMedia("(pointer: fine)").matches) return;
              event.preventDefault();
              submit();
            }}
            className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base leading-snug text-ink-900 placeholder:text-ink-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none sm:text-[15px]"
          />
          <button type="submit" disabled={!canSend} aria-label={t("messagesModule.thread.send")} className={buttonClass("primary", "w-11 shrink-0 px-0!")}>
            <SendHorizontal aria-hidden className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}

function Details({ conversation, contextTitle, onBlocked }: { conversation: Conversation; contextTitle: string; onBlocked: () => void }) {
  const { t } = useTranslation();
  const isMember = conversation.viewerRole === "member";
  const other = conversation.people[0];
  return (
    <Dialog
      trigger={<><Info aria-hidden className="h-5 w-5" /><span className="sr-only">{t("messagesModule.details.button")}</span></>}
      triggerVariant="quiet"
      triggerClassName="w-11 shrink-0 px-0!"
      title={t("messagesModule.details.button")}
    >
      {(close) => (
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            <dt className="text-ink-500">{t("messagesModule.details.about")}</dt>
            <dd className="font-medium text-ink-900">{contextTitle}</dd>
            <dt className="text-ink-500">{t("messagesModule.details.people")}</dt>
            <dd className="font-medium text-ink-900">
              {conversation.people.map((person) => <span key={person.id} className="block">{person.name}</span>)}
              {isMember && <span className="block">{t("messagesModule.you")}</span>}
            </dd>
          </dl>
          {conversation.hasMinor && <p className="text-sm leading-relaxed text-ink-600">{t("messagesModule.details.guardianAccess")}</p>}
          <div className="border-t border-border-default pt-5">
            <p className="mb-2 text-sm leading-relaxed text-ink-500">{t("messagesModule.details.reportHint")}</p>
            <ReportButton entityType="conversation" entityId={conversation.id} />
          </div>
          {isMember && other && conversation.contextType !== "guardian" && conversation.state !== "blocked" && (
            <ActionForm
              action={blockMemberAction}
              confirm={t("messagesModule.details.blockConfirm", { name: other.name })}
              onSuccess={() => { close(); onBlocked(); }}
              className="border-t border-border-default pt-5"
            >
              <input type="hidden" name="userId" value={other.id} />
              <p className="mb-3 text-sm leading-relaxed text-ink-500">{t("messagesModule.details.blockHint")}</p>
              <SubmitButton variant="danger">{t("messagesModule.details.block", { name: other.name })}</SubmitButton>
            </ActionForm>
          )}
        </div>
      )}
    </Dialog>
  );
}
