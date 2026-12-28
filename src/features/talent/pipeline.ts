import type { Stage } from "./constants.ts";

interface MoveContext { stage: Stage; hasSubmittedAssessment: boolean; openInvitation: "pending" | "accepted" | null }

/**
 * Stages a person can choose by hand. "Invited" is reached only by sending
 * an invitation, so it is never offered. move_talent_entry() enforces the
 * same rules; this keeps the form from offering a move that would fail.
 */
export function availableMoves({ stage, hasSubmittedAssessment, openInvitation }: MoveContext): Stage[] {
  if (stage === "outcome") return [];
  if (openInvitation) return ["outcome"];
  const manual: Stage[] = ["discovered", "reviewed", "assessed", "shortlisted"];
  return [...manual.filter((next) => next !== stage && (next !== "assessed" || hasSubmittedAssessment)), "outcome"];
}

export function availableOutcomes(openInvitation: MoveContext["openInvitation"]) {
  return openInvitation === "accepted" ? (["selected", "not_selected", "withdrawn"] as const) : (["not_selected", "withdrawn"] as const);
}
