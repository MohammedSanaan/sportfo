// Pure helpers shared by the member's verification pages and the staff queue.

export const OPEN_STATUSES = ["submitted", "under_review", "clarification"];
export const DECIDED_STATUSES = ["verified", "rejected", "revoked", "expired", "withdrawn"];
export const CLAIM_TYPES = ["identity", "qualification"] as const;
export type ClaimType = (typeof CLAIM_TYPES)[number];

export function isClaimType(value: string): value is ClaimType {
  return (CLAIM_TYPES as readonly string[]).includes(value);
}

/** Date of birth corrections are filed as identity checks; name them for what they are. */
export function claimLabelKey(subjectType: string, subjectId: string): string {
  return `verificationModule.types.${subjectId.startsWith("dob:") ? "date_of_birth" : subjectType}`;
}

/** The status people should see: a verified claim past its end date has expired, even before the nightly update. */
export function effectiveStatus(status: string, expiresAt: string | null, today: string): string {
  return status === "verified" && expiresAt !== null && expiresAt < today ? "expired" : status;
}

export function eventLabelKey(fromStatus: string | null, toStatus: string): string {
  return `verificationModule.events.${toStatus === "submitted" && fromStatus ? "resubmitted" : toStatus}`;
}

/** Whole hours since a moment, never negative. */
export function hoursSince(value: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(value)) / 3_600_000));
}
