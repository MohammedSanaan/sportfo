export type RequestSide = "provider" | "client" | "guardian" | "staff";

export interface RequestSnapshot {
  status: string;
  startsAt: string | null;
  completedAt: string | null;
  /** The newest terms are waiting for a decision. */
  hasOpenTerms: boolean;
  clientIsMinor: boolean;
  /** null when no feedback has been given. */
  feedback: string | null;
}

export interface RequestPermissions {
  message: boolean; propose: boolean; decide: boolean; waitsForGuardian: boolean;
  start: boolean; complete: boolean; dispute: boolean; close: boolean; feedback: boolean; resolve: boolean;
}

const HOUR = 3_600_000;
const OPEN = ["new", "clarification", "pending"];

// Which buttons to show. The RPCs enforce the same rules; this only avoids
// offering something that would be refused.
export function requestPermissions(request: RequestSnapshot, side: RequestSide, now = Date.now()): RequestPermissions {
  const { status, clientIsMinor } = request;
  const start = request.startsAt ? Date.parse(request.startsAt) : Infinity;
  const isParty = side !== "staff";
  const isProvider = side === "provider";
  const isClientSide = side === "client" || side === "guardian";
  const decidesForClient = clientIsMinor ? side === "guardian" : side === "client";
  const isUpcoming = status === "confirmed" && start > now;
  const awaitsDecision = request.hasOpenTerms && (status === "pending" || isUpcoming);
  return {
    message: isParty && (OPEN.includes(status) || status === "disputed"),
    propose: isProvider && (OPEN.includes(status) || isUpcoming),
    decide: awaitsDecision && decidesForClient,
    waitsForGuardian: awaitsDecision && side === "client" && clientIsMinor,
    start: isProvider && status === "confirmed" && start - HOUR <= now,
    complete: isProvider && status === "in_progress",
    dispute: isParty && (status === "in_progress" || (status === "confirmed" && start <= now)
      || (status === "completed" && request.completedAt !== null && now - Date.parse(request.completedAt) < 14 * 24 * HOUR)),
    close: isParty && (OPEN.includes(status) || (isUpcoming && !(side === "client" && clientIsMinor))),
    feedback: isClientSide && status === "completed" && (request.feedback === null || request.feedback === "rejected"),
    resolve: side === "staff" && status === "disputed",
  };
}
