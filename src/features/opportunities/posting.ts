// Pure rules for listings. The database enforces all of them again; these
// decide what the interface offers and says.
export const OPPORTUNITY_TYPES = ["trial", "scholarship", "sponsorship", "course", "training", "camp", "selection"] as const;
export const MODES = ["in_person", "hybrid", "online"] as const;
export const GENDERS = ["any", "female", "male"] as const;
export const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "internship", "volunteer"] as const;
export const SALARY_PERIODS = ["month", "year", "day", "session"] as const;
export const DOCUMENT_CATEGORIES = ["identity", "certificate", "medical", "education", "sporting", "media", "resume", "other"] as const;

export type PostingKind = "opportunity" | "job";
export type PostingAction = "submit" | "recall" | "pause" | "resume" | "close" | "archive";

export const KIND_PATH: Record<PostingKind, "opportunities" | "jobs"> = { opportunity: "opportunities", job: "jobs" };

export function postingHref(kind: string, slug: string): string {
  return `/${kind === "job" ? "jobs" : "opportunities"}/${slug}`;
}

export function managePath(orgSlug: string, kind: PostingKind, ...rest: string[]): string {
  return ["/workspace/organisations", orgSlug, KIND_PATH[kind], ...rest].join("/");
}

/** A published listing past its deadline is "expired" everywhere, though the stored status is unchanged. */
export function effectiveStatus(posting: { status: string; deadline: string | null }, today: string): string {
  return posting.status === "published" && (!posting.deadline || posting.deadline < today) ? "expired" : posting.status;
}

const ACTIONS: Record<string, PostingAction[]> = {
  draft: ["submit", "archive"],
  rejected: ["submit", "archive"],
  in_review: ["recall"],
  published: ["pause", "close"],
  paused: ["resume", "close"],
  expired: ["archive"],
  closed: ["archive"],
  removed: ["archive"],
};

export function availableActions(status: string): PostingAction[] {
  return ACTIONS[status] ?? [];
}

export function isEditable(status: string): boolean {
  return ["draft", "rejected", "published", "expired", "paused"].includes(status);
}

export interface EligibilityProfile {
  age: number | null;
  gender: string | null;
  sports: string[];
  isMinor: boolean;
  hasApplicationConsent: boolean;
}

export type EligibilityResult = "met" | "unmet" | "unknown";
export interface EligibilityCheck { key: "age" | "gender" | "sport" | "experience" | "consent"; result: EligibilityResult }

const plainSport = (value: string) => value.replace(/\s*\(.*\)\s*$/, "").trim().toLowerCase();

/** Only the checks the listing actually calls for. */
export function checkEligibility(
  posting: { min_age: number | null; max_age: number | null; gender: string; sport: string | null; min_experience: number | null },
  profile: EligibilityProfile,
): EligibilityCheck[] {
  const checks: EligibilityCheck[] = [];
  if (posting.min_age !== null || posting.max_age !== null) {
    const inRange = profile.age !== null && profile.age >= (posting.min_age ?? 0) && profile.age <= (posting.max_age ?? 200);
    checks.push({ key: "age", result: profile.age === null ? "unknown" : inRange ? "met" : "unmet" });
  }
  if (posting.gender !== "any") {
    const known = profile.gender === "male" || profile.gender === "female";
    checks.push({ key: "gender", result: !known ? "unknown" : profile.gender === posting.gender ? "met" : "unmet" });
  }
  if (posting.sport) {
    const wanted = plainSport(posting.sport);
    checks.push({ key: "sport", result: profile.sports.some((sport) => plainSport(sport) === wanted) ? "met" : "unknown" });
  }
  if (posting.min_experience) checks.push({ key: "experience", result: "unknown" });
  if (profile.isMinor) checks.push({ key: "consent", result: profile.hasApplicationConsent ? "met" : "unmet" });
  return checks;
}

/** Age limits and guardian consent stop an application; the rest is advice. */
export function blocksApplying(checks: EligibilityCheck[]): boolean {
  return checks.some((check) => check.result === "unmet" && (check.key === "age" || check.key === "consent"));
}

export function ageOn(dateOfBirth: string | null | undefined, today: string): number | null {
  if (!dateOfBirth) return null;
  const years = Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  return today.slice(5) < dateOfBirth.slice(5) ? years - 1 : years;
}
