export type SupportSide = "sponsor" | "applicant" | "guardian" | "staff";
export interface SupportTotals { committed: number; received: number; allocated: number; utilised: number }

const UNDECIDED = ["submitted", "under_review", "clarification"];
const ACTIVE = ["committed", "received", "allocated"];

export function sumRecords(committed: number, records: Array<{ stage: string; amount_inr: number | null }>): SupportTotals {
  const total = (stage: string) => records.reduce((sum, record) => (record.stage === stage ? sum + (record.amount_inr ?? 0) : sum), 0);
  return { committed, received: total("received"), allocated: total("allocated"), utilised: total("utilised") };
}

// Mirrors the RPC rules so the page only offers what will be accepted.
export function supportPermissions(status: string, side: SupportSide, totals: SupportTotals) {
  const isSponsor = side === "sponsor";
  const isRecipient = side === "applicant" || side === "guardian";
  const isActive = ACTIVE.includes(status);
  return {
    review: isSponsor && status === "submitted",
    decide: isSponsor && UNDECIDED.includes(status),
    message: (isSponsor || isRecipient) && !["declined", "withdrawn", "cancelled"].includes(status),
    withdraw: isRecipient && [...UNDECIDED, "committed"].includes(status),
    release: isSponsor && isActive && totals.received < totals.committed,
    addUpdate: (isSponsor || isRecipient) && (isActive || status === "utilised"),
    /** Stages the recipient can record now, with what is left for each. */
    record: isRecipient && isActive
      ? ([["received", totals.committed - totals.received], ["allocated", totals.received - totals.allocated], ["utilised", totals.allocated - totals.utilised]] as const)
          .filter(([, left]) => left > 0).map(([stage, left]) => ({ stage, left }))
      : [],
  };
}
