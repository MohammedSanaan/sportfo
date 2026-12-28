import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Page not found | SportFo" };

export default async function NotFound() {
  const { t } = await getServerTranslations();
  return (
    <Container className="flex flex-1 flex-col items-start justify-center py-20 sm:py-28">
      <h1 className="text-3xl font-bold tracking-tight text-balance text-ink-900 sm:text-4xl">{t("mobileModule.notFound.title")}</h1>
      <p className="mt-3 max-w-md text-lg leading-relaxed text-ink-600">{t("mobileModule.notFound.description")}</p>
      <div className="mt-8 flex flex-wrap gap-2.5">
        <Link href="/" className={buttonClass()}>{t("mobileModule.error.home")}</Link>
        <Link href="/opportunities" className={buttonClass("secondary")}>{t("mobileModule.notFound.explore")}</Link>
      </div>
    </Container>
  );
}
