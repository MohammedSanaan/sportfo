import type { ReactNode } from "react";
import { getServerTranslations } from "@/i18n/server";
import { formatDate } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";
import { ageLabel, datesLabel, modeLabel, payLabel, placeLabel } from "../labels";
import type { Posting } from "../queries";

export async function PostingFacts({ posting }: { posting: Posting }) {
  const { t, locale } = await getServerTranslations();
  const isJob = posting.kind === "job";
  const fact = (key: string) => t(`opportunitiesModule.detail.fact.${key}`);
  const jobFact = (key: string) => t(`jobsModule.detail.fact.${key}`);
  const where = posting.mode === "online" ? null : [posting.venue, placeLabel(t, posting)].filter(Boolean).join(", ");
  const documents = posting.requested_documents.map((value) => t(`opportunitiesModule.documentCategories.${value}`)).join(", ");
  const dates = datesLabel(t, posting.starts_on, posting.ends_on, locale);
  const facts: Array<[string, ReactNode]> = [
    [fact("deadline"), posting.deadline && formatDate(posting.deadline, locale)],
    ...(isJob
      ? [
          [jobFact("employment"), posting.employment_type && t(`jobsModule.employment.${posting.employment_type}`)],
          [jobFact("workplace"), modeLabel(t, posting)],
          [jobFact("pay"), payLabel(t, posting) ?? t("jobsModule.detail.payHidden")],
          [jobFact("experience"), posting.min_experience ? t("jobsModule.detail.experienceYears", { years: posting.min_experience }) : t("jobsModule.detail.experienceNone")],
        ] satisfies Array<[string, ReactNode]>
      : [
          [fact("type"), t(`opportunitiesModule.types.${posting.type}`)],
          [fact("format"), modeLabel(t, posting)],
          [fact("fee"), posting.fee_amount > 0 ? formatInr(posting.fee_amount) : t("opportunitiesModule.detail.noFee")],
        ] satisfies Array<[string, ReactNode]>),
    [fact("where"), where],
    [fact("sport"), posting.sport ?? (isJob ? null : t("opportunitiesModule.detail.allSports"))],
    [isJob ? jobFact("starts") : fact("dates"), dates],
    [fact("ages"), ageLabel(t, posting.min_age, posting.max_age)],
    [fact("openTo"), posting.gender === "any" ? null : t(`opportunitiesModule.genders.${posting.gender}`)],
    [isJob ? jobFact("openings") : fact("openings"), posting.openings],
    [fact("documents"), documents],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-1">
      {facts.filter(([, value]) => Boolean(value)).map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-ink-500">{label}</dt>
          <dd className="mt-0.5 font-medium break-words text-ink-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export async function PostingText({ posting }: { posting: Posting }) {
  const { t } = await getServerTranslations();
  const strings = posting.kind === "job" ? "jobsModule" : "opportunitiesModule";
  const sections: Array<[string, string | null]> = [["about", posting.description], ["requirements", posting.requirements], ["support", posting.support_details]];
  return (
    <div className="flex flex-col gap-8">
      {sections.filter(([, body]) => body).map(([key, body]) => (
        <section key={key}>
          <h2 className="text-lg font-semibold tracking-tight text-ink-900">{t(`${strings}.detail.${key}`)}</h2>
          <p className="mt-2 max-w-prose text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{body}</p>
        </section>
      ))}
    </div>
  );
}
