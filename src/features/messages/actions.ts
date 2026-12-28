"use server";

import { revalidatePath } from "next/cache";
import { actionError, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { getServerTranslations } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";

/** Opens the conversation and sends its first message in one step, so nobody creates an empty one. */
export async function startConversationAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const body = text(form, "body");
  if (!body) return { ok: false, fieldErrors: { body: t("messagesModule.contact.placeholder") } };
  if (body.length > 4000) return { ok: false, fieldErrors: { body: t("messagesModule.thread.tooLong") } };
  const supabase = await createClient();
  const opened = await supabase.rpc("open_conversation", {
    p_to: text(form, "to"),
    p_type: optionalText(form, "type") ?? undefined,
    p_id: optionalText(form, "id") ?? undefined,
  });
  if (opened.error) return actionError("open_conversation", opened.error);
  const sent = await supabase.rpc("send_message", { p_conversation: opened.data, p_message_id: text(form, "messageId"), p_body: body });
  if (sent.error) return actionError("send_message", sent.error);
  revalidatePath("/workspace/messages", "layout");
  return { ok: true, redirectTo: `/workspace/messages/${opened.data}` };
}

export async function blockMemberAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const supabase = await createClient();
  const { error } = await supabase.rpc("block_member", { p_user: text(form, "userId") });
  if (error) return actionError("block_member", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: t("messagesModule.details.blockedToast") };
}

export async function unblockMemberAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const supabase = await createClient();
  const { error } = await supabase.rpc("unblock_member", { p_user: text(form, "userId") });
  if (error) return actionError("unblock_member", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: t("messagesModule.blocked.unblockedToast") };
}
