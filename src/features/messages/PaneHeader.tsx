import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getServerTranslations } from "@/i18n/server";

/** Heading for the non-conversation screens inside the messages pane. */
export async function PaneHeader({ title, description }: { title: string; description?: string }) {
  const { t } = await getServerTranslations();
  return (
    <header>
      <Link href="/workspace/messages" className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-500 hover:text-brand-700 lg:hidden">
        <ChevronLeft aria-hidden className="h-4 w-4" />
        {t("messagesModule.title")}
      </Link>
      <h1 className="text-xl font-bold tracking-tight text-ink-900">{title}</h1>
      {description && <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-500">{description}</p>}
    </header>
  );
}
