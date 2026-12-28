import { cache } from "react";
import { notFound } from "next/navigation";
import { requireOrg } from "@/features/organisations/get-org";
import { getMemberCards } from "@/lib/access/member-cards";
import { createClient } from "@/lib/supabase/server";
import { EVENT_ROLES, isUuid } from "./labels";

/** One event for its organising team, with its private details. 404s for anyone else. */
export const getManagedEvent = cache(async (orgSlug: string, eventId: string) => {
  const session = await requireOrg(orgSlug, [...EVENT_ROLES]);
  if (!isUuid(eventId)) notFound();
  const { data: event, error } = await session.supabase
    .from("events")
    .select("*, event_private(contact_user_id, joining_details, review_note), event_categories(*)")
    .eq("id", eventId)
    .eq("org_id", session.org.id)
    .order("position", { referencedTable: "event_categories" })
    .maybeSingle();
  if (error) throw new Error(`Loading event failed: ${error.message}`);
  if (!event) notFound();
  return { ...session, event };
});

export const getPublicEvent = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select("*, event_categories(*), organisations(id, slug, name, verification_status, verified_until, logo_path)")
    .eq("slug", slug)
    .order("position", { referencedTable: "event_categories" })
    .maybeSingle();
  if (error) throw new Error(`Loading event failed: ${error.message}`);
  return data;
});

export interface Person { id: string; name: string; isChild: boolean; hasConsent: boolean }

/** The signed-in person followed by the children they're a verified guardian of. */
export async function getMyPeople(userId: string): Promise<Person[]> {
  const supabase = await createClient();
  const { data: links, error } = await supabase
    .from("guardian_links").select("child_user_id").eq("guardian_user_id", userId).eq("status", "verified");
  if (error) console.error("guardian_links failed:", error);
  const ids = [userId, ...(links ?? []).map((link) => link.child_user_id)];
  const [cards, { data: consents }] = await Promise.all([
    getMemberCards(supabase, ids),
    supabase.from("guardian_consents").select("child_user_id").in("child_user_id", ids).eq("purpose", "events").eq("status", "granted"),
  ]);
  const consented = new Set((consents ?? []).map((row) => row.child_user_id));
  return ids.map((id) => ({
    id,
    name: cards.get(id)?.displayName ?? "SportFo member",
    isChild: id !== userId,
    hasConsent: !cards.get(id)?.isJunior || consented.has(id),
  }));
}

/** Team members who can answer participants' questions. */
export async function getContactOptions(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("organisation_members").select("user_id, role").eq("org_id", orgId).eq("status", "active").in("role", [...EVENT_ROLES, "coach", "staff"]);
  const cards = await getMemberCards(supabase, (data ?? []).map((member) => member.user_id));
  return (data ?? []).map((member) => ({ value: member.user_id, label: cards.get(member.user_id)?.displayName ?? member.role }));
}
