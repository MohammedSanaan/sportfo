import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { sportSlug } from "@/features/directory/sports";
import { getSiteOrigin } from "@/lib/site";
import { getSports } from "@/lib/sports/server";
import { getAllStorySlugs } from "@/lib/stories/data";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/supabase";

// Rebuilt at most once an hour, so crawlers don't query the database each time.
export const revalidate = 3600;

const PAGES = ["", "/opportunities", "/jobs", "/events", "/services", "/organisations", "/sports", "/stories", "/register", "/help", "/privacy", "/terms", "/safeguarding"];

/**
 * Public listings only, read as a signed-out visitor. Member profiles are
 * left out on purpose: search engines shouldn't be handed a list of people.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const { url, anonKey } = getSupabaseEnv();
  const supabase = createClient<Database>(url, anonKey, { auth: { persistSession: false } });

  const [organisations, postings, events, services] = await Promise.all([
    supabase.from("organisations").select("slug, updated_at").eq("is_public", true).eq("status", "active").limit(1000),
    supabase.from("postings").select("slug, kind, updated_at").eq("status", "published").order("updated_at", { ascending: false }).limit(1000),
    supabase.from("events").select("slug, updated_at").eq("status", "published").order("updated_at", { ascending: false }).limit(1000),
    supabase.from("service_listings").select("slug, updated_at").eq("status", "published").limit(1000),
  ]);
  for (const { error } of [organisations, postings, events, services]) {
    if (error) console.error("Sitemap is missing some listings:", error.message);
  }

  const entry = (path: string, updatedAt?: string) => ({ url: `${origin}${path}`, ...(updatedAt && { lastModified: updatedAt }) });
  return [
    ...PAGES.map((path) => entry(path)),
    ...(await getSports()).catalog.map(({ sport }) => entry(`/sports/${sportSlug(sport)}`)),
    ...getAllStorySlugs().map((slug) => entry(`/stories/${slug}`)),
    ...(organisations.data ?? []).map((row) => entry(`/organisations/${row.slug}`, row.updated_at)),
    ...(postings.data ?? []).map((row) => entry(`/${row.kind === "job" ? "jobs" : "opportunities"}/${row.slug}`, row.updated_at)),
    ...(events.data ?? []).map((row) => entry(`/events/${row.slug}`, row.updated_at)),
    ...(services.data ?? []).map((row) => entry(`/services/${row.slug}`, row.updated_at)),
  ];
}
