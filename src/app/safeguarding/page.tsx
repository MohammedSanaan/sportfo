import type { Metadata } from "next";
import { buttonClass } from "@/components/workspace/button-class";
import { PolicyPage } from "@/features/legal/PolicyPage";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = {
  title: "Safeguarding and complaints | SportFo",
  description: "How SportFo protects young people, how to report a concern and how to complain.",
};

export default async function SafeguardingPage() {
  const { t } = await getServerTranslations();
  return (
    <PolicyPage
      page="safeguarding"
      updated="2026-12-27"
      sections={["report", "protect", "next", "complain", "organisations"]}
      lead={
        <section className="rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight text-ink-900">{t("mobileModule.safeguarding.urgentTitle")}</h2>
          <p className="mt-1 leading-relaxed text-ink-600">{t("mobileModule.safeguarding.urgentBody")}</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <a href="tel:112" className={buttonClass()}>{t("mobileModule.safeguarding.call112")}</a>
            <a href="tel:1098" className={buttonClass("secondary")}>{t("mobileModule.safeguarding.call1098")}</a>
          </div>
        </section>
      }
    />
  );
}
