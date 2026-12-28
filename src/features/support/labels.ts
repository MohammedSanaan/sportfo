type T = (key: string, vars?: Record<string, string | number>) => string;

export function ageRange(t: T, min: number | null, max: number | null): string {
  if (min !== null && max !== null) return t("supportModule.detail.ageBetween", { min, max });
  if (min !== null) return t("supportModule.detail.ageFrom", { min });
  return max !== null ? t("supportModule.detail.ageTo", { max }) : t("supportModule.detail.anyAge");
}

const TONES: Record<string, "info" | "success" | "warning" | "neutral"> = { committed: "info", received: "info", allocated: "info", utilised: "success", declined: "neutral", cancelled: "neutral" };

/** Support has its own stages; the rest use the shared status words. */
export const applicationStatus = (t: T, status: string) => ({ status, label: t(`supportModule.status.${status}`), tone: TONES[status] });
