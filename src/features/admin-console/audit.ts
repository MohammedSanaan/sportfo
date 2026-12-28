import { dateParam, param } from "./query";

export interface AuditRow {
  id: number; created_at: string; actor_sportfo_id: string | null; actor_name: string | null; action: string; entity_type: string; entity_id: string | null;
  organisation: string | null; reason: string | null; metadata: Record<string, unknown>;
}

export const AUDIT_FILTERS = ["q", "area", "actor", "from", "to"] as const;
export type AuditFilters = Record<(typeof AUDIT_FILTERS)[number], string>;

/** Shared by the page and the export, so both always show the same entries. */
export function auditFilters(get: (name: string) => string | string[] | undefined): AuditFilters {
  return {
    q: param(get("q")).slice(0, 100), area: param(get("area")).slice(0, 40), actor: param(get("actor")).slice(0, 20),
    from: dateParam(get("from")), to: dateParam(get("to")),
  };
}
