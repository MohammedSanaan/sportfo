/** Where members write for help. Set NEXT_PUBLIC_SUPPORT_EMAIL to change it. */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@sportfo.com";

/** Where safety concerns and formal complaints go. Falls back to support until a dedicated address exists. */
export const GRIEVANCE_EMAIL = process.env.NEXT_PUBLIC_GRIEVANCE_EMAIL || SUPPORT_EMAIL;
