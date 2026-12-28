import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { getServerTranslations } from "@/i18n/server";
import { SUPPORT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Help centre | SportFo",
  description: "Short answers to common questions about SportFo.",
};

const GROUPS = {
  start: ["account", "id", "language"],
  profile: ["visibility", "verification", "rejected"],
  family: ["consent", "withdraw"],
  take: ["apply", "organiser", "payment"],
  account: ["data", "report", "push"],
} as const;

export default async function HelpPage() {
  const { t } = await getServerTranslations();
  const h = (key: string, vars?: Record<string, string>) => t(`mobileModule.help.${key}`, vars);

  return (
    <Container className="py-10 sm:py-14">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-balance text-ink-900 sm:text-4xl">{h("title")}</h1>
        <p className="mt-3 text-lg leading-relaxed text-pretty text-ink-600">{h("description")}</p>
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-16">
        <div className="flex flex-col gap-10">
          {Object.entries(GROUPS).map(([group, questions]) => (
            <section key={group}>
              <h2 className="text-xl font-semibold tracking-tight text-ink-900">{h(`groups.${group}.title`)}</h2>
              <div className="mt-3 divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
                {questions.map((question) => (
                  <details key={question} id={`${group}-${question}`} className="group scroll-mt-24">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 font-medium text-ink-900 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                      {h(`groups.${group}.${question}.q`)}
                      <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-ink-400 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
                    </summary>
                    <p className="max-w-prose px-5 pb-5 leading-relaxed text-pretty text-ink-600">{h(`groups.${group}.${question}.a`)}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="flex flex-col gap-8 text-sm leading-relaxed text-ink-600">
          <section>
            <h2 className="text-base font-semibold text-ink-900">{h("contactTitle")}</h2>
            <p className="mt-1">{h("contactBody", { email: SUPPORT_EMAIL })}</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center font-medium text-brand-700 underline-offset-4 hover:underline">{SUPPORT_EMAIL}</a>
          </section>
          <section>
            <h2 className="text-base font-semibold text-ink-900">{h("safetyTitle")}</h2>
            <p className="mt-1">{h("safetyBody")}</p>
            <Link href="/safeguarding" className="inline-flex min-h-11 items-center gap-1 font-medium text-brand-700 underline-offset-4 hover:underline">
              {h("safetyLink")}
              <ChevronRight aria-hidden className="h-4 w-4" />
            </Link>
          </section>
        </aside>
      </div>
    </Container>
  );
}
