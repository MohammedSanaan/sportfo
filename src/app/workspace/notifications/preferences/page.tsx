import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { PushToggle } from "@/features/mobile/PushToggle";
import { NOTIFICATION_CATEGORIES } from "@/features/notifications/categories";
import { PreferencesForm, type Preferences } from "@/features/notifications/PreferencesForm";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Notification preferences | SportFo" };

export default async function NotificationPreferencesPage() {
  const { user, supabase } = await requireUser("/workspace/notifications/preferences");
  const { t } = await getServerTranslations();
  const { data, error } = await supabase.from("notification_preferences").select("category, in_app, push").eq("user_id", user.id);
  if (error) throw new Error(`notification_preferences failed: ${error.message}`);
  const saved = new Map(data.map((row) => [row.category, row]));
  // No row means everything is on.
  const initial: Preferences = Object.fromEntries(
    NOTIFICATION_CATEGORIES.map((category) => [category, { inApp: saved.get(category)?.in_app ?? true, push: saved.get(category)?.push ?? true }]),
  );
  return (
    <>
      <PageHeader
        title={t("messagesModule.preferences.title")}
        description={t("messagesModule.preferences.description")}
        back={{ href: "/workspace/notifications", label: t("messagesModule.preferences.back") }}
      />
      <div className="flex max-w-3xl flex-col gap-5">
        <PushToggle />
        <Panel title={t("messagesModule.preferences.topics")} description={t("messagesModule.preferences.topicsHint")}>
          <PreferencesForm initial={initial} />
        </Panel>
      </div>
    </>
  );
}
