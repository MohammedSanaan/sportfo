import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { getServerTranslations } from "@/i18n/server";
import { GRIEVANCE_EMAIL, SUPPORT_EMAIL } from "@/lib/contact";
import { formatDate } from "@/lib/format-date";
import { RichText } from "./RichText";

interface PolicyPageProps {
  /** Key inside mobileModule, for example "privacy". */
  page: "privacy" | "terms" | "safeguarding";
  sections: readonly string[];
  /** ISO date of the last wording change. */
  updated: string;
  lead?: ReactNode;
}

export async function PolicyPage({ page, sections, updated, lead }: PolicyPageProps) {
  const { t } = await getServerTranslations();
  const base = `mobileModule.${page}`;
  const email = page === "safeguarding" ? GRIEVANCE_EMAIL : SUPPORT_EMAIL;

  return (
    <Container className="py-10 sm:py-14">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-balance text-ink-900 sm:text-4xl">{t(`${base}.title`)}</h1>
        <p className="mt-3 text-lg leading-relaxed text-pretty text-ink-600">{t(`${base}.description`)}</p>
        <p className="mt-3 text-sm text-ink-500">{t("mobileModule.policy.updated", { date: formatDate(updated) })}</p>
      </header>

      <div role="note" className="mt-8 max-w-2xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
        <strong className="font-semibold">{t("mobileModule.policy.draftTitle")}.</strong> {t("mobileModule.policy.draftBody")}
      </div>

      {lead && <div className="mt-8 max-w-2xl">{lead}</div>}

      <div className="mt-10 grid gap-10 lg:grid-cols-[15rem_minmax(0,42rem)] lg:gap-16">
        <nav aria-labelledby="contents" className="lg:order-first">
          <div className="lg:sticky lg:top-24">
            <h2 id="contents" className="text-sm font-semibold text-ink-900">{t("mobileModule.policy.contents")}</h2>
            <ol className="mt-2 flex flex-col">
              {sections.map((section) => (
                <li key={section}>
                  <a href={`#${section}`} className="flex min-h-11 items-center text-sm text-ink-600 hover:text-brand-700 lg:min-h-9">{t(`${base}.sections.${section}.title`)}</a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <div className="flex flex-col gap-10">
          {sections.map((section) => (
            <section key={section} id={section} className="scroll-mt-24">
              <h2 className="mb-3 text-xl font-semibold tracking-tight text-ink-900">{t(`${base}.sections.${section}.title`)}</h2>
              <RichText text={t(`${base}.sections.${section}.body`, { email })} />
            </section>
          ))}
          <section className="border-t border-border-default pt-8">
            <h2 className="mb-2 text-xl font-semibold tracking-tight text-ink-900">{t("mobileModule.policy.contactTitle")}</h2>
            <a href={`mailto:${email}`} className="inline-flex min-h-11 items-center font-medium text-brand-700 underline-offset-4 hover:underline">
              {t("mobileModule.policy.contactBody", { email })}
            </a>
          </section>
        </div>
      </div>
    </Container>
  );
}
