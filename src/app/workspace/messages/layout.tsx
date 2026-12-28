import { loadInbox } from "@/features/messages/data";
import { MessagesFrame } from "@/features/messages/MessagesFrame";
import { requireUser } from "@/lib/access/get-access";

export default async function MessagesLayout({ children }: LayoutProps<"/workspace/messages">) {
  const { user, supabase } = await requireUser("/workspace/messages");
  const { items, error } = await loadInbox(supabase, user.id);
  return <MessagesFrame meId={user.id} conversations={items} failed={error}>{children}</MessagesFrame>;
}
