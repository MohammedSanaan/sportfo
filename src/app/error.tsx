"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { trackEvent } from "@/lib/analytics/track";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { t } = useTranslation();
  useEffect(() => {
    console.error(error);
    trackEvent("client_error");
  }, [error]);

  return (
    <Container className="flex flex-1 flex-col items-start justify-center py-20 sm:py-28">
      <h1 className="text-3xl font-bold tracking-tight text-balance text-ink-900 sm:text-4xl">{t("mobileModule.error.title")}</h1>
      <p className="mt-3 max-w-md text-lg leading-relaxed text-ink-600">{t("mobileModule.error.description")}</p>
      <div className="mt-8 flex flex-wrap gap-2.5">
        <button type="button" onClick={() => retry()} className={buttonClass()}>{t("mobileModule.tryAgain")}</button>
        <Link href="/" className={buttonClass("secondary")}>{t("mobileModule.error.home")}</Link>
      </div>
      {error.digest && <p className="mt-6 text-sm text-ink-500">{t("mobileModule.error.reference", { digest: error.digest })}</p>}
    </Container>
  );
}
