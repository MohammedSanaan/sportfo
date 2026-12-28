import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import { getMemberCards } from "@/lib/access/member-cards";
import type { Attachment, ThreadMessage } from "./thread-model";

// Used from both Server Components and the polling client; everything here
// runs as the signed-in member, so the database decides what comes back.

type Client = SupabaseClient<Database>;

export const INBOX_PAGE = 20;
export const MESSAGE_PAGE = 40;

export type ConversationState = "open" | "consent" | "ended" | "blocked" | "locked";

export interface Person { id: string; name: string; photoUrl: string | null; isJunior: boolean }

export interface Conversation {
  id: string;
  contextType: string;
  title: string;
  viewerRole: "member" | "guardian";
  hasMinor: boolean;
  state: ConversationState;
  createdAt: string;
  lastMessageAt: string;
  lastSenderId: string | null;
  lastBody: string | null;
  lastDeleted: boolean;
  lastAttachment: boolean;
  unread: number;
  readers: { userId: string; lastReadAt: string }[];
  /** The other member; for a guardian, both members. */
  people: Person[];
}

export async function loadInbox(supabase: Client, meId: string, options: { before?: string; id?: string } = {}): Promise<{ items: Conversation[]; error: boolean }> {
  const { data, error } = await supabase.rpc("get_inbox", { p_before: options.before, p_conversation: options.id, p_limit: INBOX_PAGE });
  if (error) {
    console.error("get_inbox failed:", error);
    return { items: [], error: true };
  }
  const cards = await getMemberCards(supabase, data.flatMap((row) => [row.member_low, row.member_high]));
  const person = (id: string): Person => {
    const card = cards.get(id);
    return { id, name: card?.displayName ?? "SportFo member", photoUrl: card?.photoUrl ?? null, isJunior: card?.isJunior ?? false };
  };
  return {
    error: false,
    items: data.map((row) => ({
      id: row.id,
      contextType: row.context_type,
      title: row.title,
      viewerRole: row.viewer_role === "guardian" ? "guardian" : "member",
      hasMinor: row.has_minor,
      state: row.state as ConversationState,
      createdAt: row.created_at,
      lastMessageAt: row.last_message_at,
      lastSenderId: row.last_sender_id,
      lastBody: row.last_body,
      lastDeleted: row.last_deleted,
      lastAttachment: row.last_attachment,
      unread: row.unread,
      readers: (row.readers as { user_id: string; last_read_at: string }[]).map((r) => ({ userId: r.user_id, lastReadAt: r.last_read_at })),
      people: [row.member_low, row.member_high].filter((id) => id !== meId).map(person),
    })),
  };
}

export async function loadMessages(supabase: Client, conversationId: string, before?: string): Promise<ThreadMessage[] | null> {
  const { data, error } = await supabase.rpc("get_messages", { p_conversation: conversationId, p_before: before, p_limit: MESSAGE_PAGE });
  if (error) {
    console.error("get_messages failed:", error);
    return null;
  }
  return data
    .map((row) => ({
      id: row.id,
      senderId: row.sender_id,
      body: row.body,
      isDeleted: row.is_deleted,
      createdAt: row.created_at,
      attachments: toAttachments(row.attachments),
    }))
    .reverse();
}

function toAttachments(value: Json): Attachment[] {
  return (value as { id: string; title: string; mime_type: string; available: boolean }[]).map((a) => ({
    id: a.id, title: a.title, mimeType: a.mime_type, available: a.available,
  }));
}
