export interface RubricLevel { label: string; description: string }
export interface RubricCriterion { key: string; name: string; description: string; levels: RubricLevel[] }
export type Ratings = Record<string, { level: number | null; note: string }>;

// Both columns are jsonb written only by checked database functions, so a
// shape check at the root is enough.
export const readCriteria = (value: unknown): RubricCriterion[] => (Array.isArray(value) ? (value as RubricCriterion[]) : []);
export const readRatings = (value: unknown): Ratings => (value && typeof value === "object" && !Array.isArray(value) ? (value as Ratings) : {});

export interface TrendAssessment {
  id: string;
  amendsId: string | null;
  versionId: string;
  rubricName: string;
  version: number;
  criteria: RubricCriterion[];
  ratings: Ratings;
  assessedOn: string;
  context: string;
  conditions: string;
}
export interface TrendPoint { id: string; date: string; level: number; context: string; conditions: string }
export interface TrendGroup { versionId: string; rubricName: string; version: number; series: { criterion: RubricCriterion; points: TrendPoint[] }[] }

/**
 * Only assessments made with the same version of the same rubric are
 * comparable. Corrected originals are dropped, and a criterion needs two
 * observed levels before it says anything about change.
 */
export function groupTrends(assessments: TrendAssessment[]): TrendGroup[] {
  const superseded = new Set(assessments.map((a) => a.amendsId).filter(Boolean));
  const groups = new Map<string, TrendAssessment[]>();
  for (const a of assessments) if (!superseded.has(a.id)) groups.set(a.versionId, [...(groups.get(a.versionId) ?? []), a]);
  return [...groups.values()].flatMap((items) => {
    const ordered = [...items].sort((a, b) => a.assessedOn.localeCompare(b.assessedOn));
    const series = ordered[0].criteria.map((criterion) => ({
      criterion,
      points: ordered.flatMap((a) => {
        const level = a.ratings[criterion.key]?.level;
        return level ? [{ id: a.id, date: a.assessedOn, level, context: a.context, conditions: a.conditions }] : [];
      }),
    })).filter((entry) => entry.points.length > 1);
    return series.length ? [{ versionId: ordered[0].versionId, rubricName: ordered[0].rubricName, version: ordered[0].version, series }] : [];
  });
}

/** Horizontal position 0..1 by real elapsed time; same-day points spread evenly. */
export function trendPositions(dates: string[]): number[] {
  const times = dates.map((date) => Date.parse(date));
  const span = times[times.length - 1] - times[0];
  if (!span) return times.map((_, index) => (times.length > 1 ? index / (times.length - 1) : 0.5));
  return times.map((time) => (time - times[0]) / span);
}
