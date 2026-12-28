"use client";

import { useEffect } from "react";
import { translate } from "@/i18n/dictionary";
import "./globals.css";

// Replaces the whole page when the root layout itself fails, so it can't use
// the header, the language setting or anything else the layout provides.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  const t = (key: string, vars?: Record<string, string>) => translate("en", `mobileModule.${key}`, vars);

  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col items-center justify-center bg-surface-muted p-6 text-ink-900">
        <title>SportFo</title>
        <main className="w-full max-w-md">
          <h1 className="text-3xl font-bold tracking-tight">{t("error.title")}</h1>
          <p className="mt-3 text-lg leading-relaxed text-ink-600">{t("error.description")}</p>
          <button type="button" onClick={() => location.reload()} className="mt-8 min-h-11 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700">
            {t("tryAgain")}
          </button>
          {error.digest && <p className="mt-6 text-sm text-ink-500">{t("error.reference", { digest: error.digest })}</p>}
        </main>
      </body>
    </html>
  );
}
