import type { OrgRole } from "@/features/organisations/roles";
import type { PostingKind } from "./posting";

/** Mirrors private.can_manage_posting. */
export const POSTING_ROLES: Record<PostingKind, OrgRole[]> = {
  opportunity: ["owner", "admin", "recruiter", "organiser"],
  job: ["owner", "admin", "recruiter"],
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Postgres rejects a malformed id with an error; a bad URL should be a plain 404. */
export const isUuid = (value: string) => UUID.test(value);
