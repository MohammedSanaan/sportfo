export const NOTIFICATION_CATEGORIES = [
  "messages", "applications", "opportunities", "events", "services", "support", "talent", "organisations", "verification", "network", "guardian", "account",
] as const;

/** About safety, so the database refuses to switch them off inside SportFo. */
export const ALWAYS_ON: readonly string[] = ["guardian", "account"];
