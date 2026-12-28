// Pure list handling for the message thread, kept apart from React so the
// optimistic send, polling and paging rules can be tested.

export interface Attachment {
  id: string;
  title: string;
  mimeType: string;
  available: boolean;
}

export interface ThreadMessage {
  id: string;
  senderId: string | null;
  body: string | null;
  isDeleted: boolean;
  /** Database timestamp, kept as text: Date would drop the microseconds paging relies on. */
  createdAt: string;
  attachments: Attachment[];
}

export interface PendingMessage {
  id: string;
  body: string;
  documents: { id: string; title: string }[];
  createdAt: string;
  failed: string | null;
}

/** Combines what is on screen with a fresh page from the server; the server wins. */
export function mergeMessages(current: ThreadMessage[], incoming: ThreadMessage[]): ThreadMessage[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
}

/** Drops pending messages the server now has. */
export function settlePending(pending: PendingMessage[], messages: ThreadMessage[]): PendingMessage[] {
  const known = new Set(messages.map((message) => message.id));
  const left = pending.filter((message) => !known.has(message.id));
  return left.length === pending.length ? pending : left;
}

/** Calendar day in India, as YYYY-MM-DD. */
export function indiaDay(iso: string): string {
  return new Date(new Date(iso).getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function groupByDay<T extends { createdAt: string }>(items: T[]): { day: string; items: T[] }[] {
  const groups: { day: string; items: T[] }[] = [];
  for (const item of items) {
    const day = indiaDay(item.createdAt);
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}

/** The caller's newest message the reader has seen, or null. */
export function lastSeenMessageId(messages: ThreadMessage[], meId: string, readAt: string | null): string | null {
  if (!readAt) return null;
  return messages.findLast((message) => message.senderId === meId && !message.isDeleted && message.createdAt <= readAt)?.id ?? null;
}
