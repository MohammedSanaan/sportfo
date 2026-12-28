export const APPLICATION_STATUSES = ["submitted", "shortlisted", "interview", "accepted", "rejected", "withdrawn"] as const;
export type Decision = "shortlisted" | "interview" | "accepted" | "rejected";

export const ACTIVE_STATUSES = ["submitted", "shortlisted", "interview", "accepted"];
export const PAST_STATUSES = ["rejected", "withdrawn"];

/** What the posting team can do next. Mirrors set_application_status. */
export function nextDecisions(status: string): Decision[] {
  switch (status) {
    case "submitted": return ["shortlisted", "interview", "accepted", "rejected"];
    case "shortlisted": return ["interview", "accepted", "rejected"];
    case "interview": return ["interview", "shortlisted", "accepted", "rejected"];
    case "accepted": return ["rejected"];
    case "rejected": return ["shortlisted", "interview", "accepted"];
    default: return [];
  }
}

export function canWithdraw(status: string): boolean {
  return ACTIVE_STATUSES.includes(status);
}

/** Order used wherever disclosed details are listed. */
export const PROFILE_FIELDS = [
  "full_name", "sportfo_id", "member_type", "age", "gender", "location", "sports", "level", "club", "education", "experience", "about", "achievements",
] as const;

export type DisclosedFields = Record<string, string | string[]>;
export interface DisclosedDocument { id: string; title: string; category: string }
