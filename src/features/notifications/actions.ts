"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerTranslations } from "@/i18n/server";
import { actionError, text, type ActionResult } from "@/lib/actions/result";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { ALWAYS_ON, NOTIFICATION_CATEGORIES } from "./categories";
import { openNotification } from "./open";

export async function openNotificationAction(form: FormData): Promise<void> {
  const destination = await openNotification(await createClient(), text(form, "id"));
  revalidatePath("/workspace", "layout");
  redirect(destination);
}

/** Marks one notification read, or all of them when no id is sent. */
export async function markReadAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const user = await getAuthUser();
  if (!user) return { ok: false, message: t("workspace.signInToContinue") };
  const supabase = await createClient();
  const id = text(form, "id");
  let update = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  if (id) update = update.eq("id", id);
  const { error } = await update;
  if (error) return actionError("mark notifications read", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: id ? undefined : t("messagesModule.notifications.allRead") };
}

export async function savePreferencesAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const user = await getAuthUser();
  if (!user) return { ok: false, message: t("workspace.signInToContinue") };
  const supabase = await createClient();
  const { error } = await supabase.from("notification_preferences").upsert(
    NOTIFICATION_CATEGORIES.map((category) => ({
      user_id: user.id,
      category,
      in_app: ALWAYS_ON.includes(category) || form.has(`in_app.${category}`),
      push: form.has(`push.${category}`),
    })),
  );
  if (error) return actionError("save notification preferences", error);
  revalidatePath("/workspace/notifications/preferences");
  return { ok: true, message: t("messagesModule.preferences.saved") };
}
