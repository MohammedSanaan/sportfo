import type { Metadata } from "next";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Messages | SportFo" };

// The conversation list lives in the layout; this fills the second pane.
export default async function MessagesPage() {
  await requireUser("/workspace/messages");
  const { t } = await getServerTranslations();
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
      <p className="text-base font-semibold text-ink-900">{t("messagesModule.pickTitle")}</p>
      <p className="mt-1.5 text-sm text-ink-500">{t("messagesModule.pickDescription")}</p>
    </div>
  );
}
