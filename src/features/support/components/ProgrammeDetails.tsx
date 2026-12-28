import { Panel } from "@/components/workspace/Panel";
import { getServerTranslations } from "@/i18n/server";
import { formatDate } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";
import type { Tables } from "@/types/supabase";
import { ageRange } from "../labels";

/** The same full disclosure for members, the sponsor and reviewers. */
export async function ProgrammeDetails({ programme }: { programme: Tables<"support_programmes"> }) {
  const { t, locale } = await getServerTranslations();
  const rows = [
    ["covers", programme.need_categories.map((need) => t(`supportModule.needs.${need}`)).join(", ")],
    ["sports", programme.sports.join(", ") || t("supportModule.detail.anySport")],
    ["states", programme.states.join(", ") || t("supportModule.detail.anyState")],
    ["ages", ageRange(t, programme.min_age, programme.max_age)],
    ["cap", formatInr(programme.per_person_cap_inr)],
    ["budget", formatInr(programme.budget_inr)],
    ["deadline", formatDate(programme.deadline, locale)],
  ];
  return (
    <>
      <Panel title={t("supportModule.detail.about")}>
        <p className="text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{programme.description}</p>
        <dl className="mt-6 divide-y divide-border-default border-t border-border-default">
          {rows.map(([key, value]) => (
            <div key={key} className="grid gap-1 py-3 text-sm last:pb-0 sm:grid-cols-[10rem_1fr] sm:gap-4">
              <dt className="text-ink-500">{t(`supportModule.detail.${key}`)}</dt>
              <dd className="font-medium text-ink-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title={t("supportModule.detail.terms")}>
        <p className="text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{programme.terms}</p>
        {programme.other_criteria && (
          <>
            <h3 className="mt-5 text-sm font-semibold text-ink-900">{t("supportModule.detail.other")}</h3>
            <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{programme.other_criteria}</p>
          </>
        )}
      </Panel>
    </>
  );
}
