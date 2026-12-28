import type { TalentT } from "../strings-server";
import type { Ratings, RubricCriterion } from "../rubric";
import { Prose } from "./fields";

interface AssessmentViewProps {
  m: TalentT;
  criteria: RubricCriterion[];
  ratings: Ratings;
  observations: string | null;
  evidence: string | null;
  limitations: string | null;
}

// Levels are always shown in the rubric's own words, never as a number, and
// limitations sit with the findings they qualify.
export function AssessmentView({ m, criteria, ratings, observations, evidence, limitations }: AssessmentViewProps) {
  return (
    <div className="flex flex-col gap-6">
      <dl className="divide-y divide-border-default border-y border-border-default">
        {criteria.map((criterion) => {
          const rating = ratings[criterion.key];
          const level = rating?.level ? criterion.levels[rating.level - 1] : null;
          return (
            <div key={criterion.key} className="grid gap-1 py-3.5 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <dt className="text-sm font-medium text-ink-600">{criterion.name}</dt>
              <dd className="min-w-0 text-[15px] text-ink-800">
                <span className="font-semibold text-ink-900">{level ? level.label : m("assess.notObserved")}</span>
                {level && <span className="block text-sm leading-relaxed text-ink-500">{level.description}</span>}
                {rating?.note && <span className="mt-1 block text-sm leading-relaxed break-words text-ink-700">{rating.note}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      <Prose title={m("assess.observations")}>{observations}</Prose>
      <Prose title={m("assess.evidence")}>{evidence}</Prose>
      <Prose title={m("assess.limitations")}>{limitations}</Prose>
    </div>
  );
}
