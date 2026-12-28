interface Verifiable { verification_status: string; verified_until: string | null }

/** The status to show: a badge whose end date has passed reads as expired. `today` is YYYY-MM-DD. */
export function effectiveVerification(org: Verifiable, today: string): string {
  return org.verification_status === "verified" && org.verified_until && org.verified_until < today ? "expired" : org.verification_status;
}

/** Mirrors submit_organisation_verification: not while verified, except in the last 60 days before it ends. */
export function canSubmitVerification(org: Verifiable, today: string): boolean {
  if (effectiveVerification(org, today) !== "verified") return true;
  if (!org.verified_until) return false;
  return (Date.parse(org.verified_until) - Date.parse(today)) / 86_400_000 <= 60;
}
