export const PURPOSES = [
  "platform_participation", "profile_visibility", "scout_discovery", "messaging", "media", "events", "applications", "services", "institution_sharing",
] as const;
export type Purpose = (typeof PURPOSES)[number];
export const RELATIONSHIPS = ["mother", "father", "legal_guardian", "other"] as const;

export interface ConsentRow { purpose: string; status: string; guardian_link_id: string; notice_version: string; granted_at: string }

/** Purposes in force right now: granted, and given through a link that is still verified. */
export function activeConsents(consents: ConsentRow[], verifiedLinkIds: string[]): Map<Purpose, ConsentRow> {
  const active = new Map<Purpose, ConsentRow>();
  for (const purpose of PURPOSES) {
    const row = consents.find((consent) => consent.purpose === purpose && consent.status === "granted" && verifiedLinkIds.includes(consent.guardian_link_id));
    if (row) active.set(purpose, row);
  }
  return active;
}
