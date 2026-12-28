import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadInbox, loadMessages } from "@/features/messages/data";
import { isUuid } from "@/features/messages/is-uuid";
import { Thread } from "@/features/messages/Thread";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Conversation | SportFo" };

export default async function ConversationPage({ params }: PageProps<"/workspace/messages/[id]">) {
  const { id } = await params;
  const { user, supabase } = await requireUser(`/workspace/messages/${id}`);
  if (!isUuid(id)) notFound();
  const inbox = await loadInbox(supabase, user.id, { id });
  if (inbox.error) throw new Error("Could not load the conversation");
  const conversation = inbox.items[0];
  if (!conversation) notFound();
  const [messages, documents] = await Promise.all([
    loadMessages(supabase, id),
    supabase.from("member_documents").select("id, title").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
  ]);
  if (!messages) throw new Error("Could not load the messages");
  if (documents.error) console.error("member_documents failed:", documents.error);
  return <Thread key={id} meId={user.id} conversation={conversation} initialMessages={messages} documents={documents.data ?? []} />;
}
