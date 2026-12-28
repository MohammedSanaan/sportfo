// The complete list of product events. The database accepts only these names
// (see the product_analytics migration; a test compares the two), and stores
// daily totals: no person, device, IP address or page address.
export const PRODUCT_EVENTS = [
  "session_started",
  "registration_started",
  "opportunity_viewed",
  "job_viewed",
  "event_viewed",
  "service_viewed",
  "organisation_viewed",
  "help_viewed",
  "deep_link_opened",
  "deep_link_refused",
  "push_opened",
  "push_turned_on",
  "push_turned_off",
  "client_error",
] as const;

export type ProductEvent = (typeof PRODUCT_EVENTS)[number];

const DETAIL_PAGES: Record<string, ProductEvent> = {
  opportunities: "opportunity_viewed",
  jobs: "job_viewed",
  events: "event_viewed",
  services: "service_viewed",
  organisations: "organisation_viewed",
};

/** The event a page visit counts as, if any. */
export function eventForPath(pathname: string): ProductEvent | null {
  const [root, slug, rest] = pathname.split("/").filter(Boolean);
  if (root === "help") return "help_viewed";
  if ((root === "register" && slug) || (root === "athlete" && slug === "register")) return "registration_started";
  return slug && !rest && Object.hasOwn(DETAIL_PAGES, root) ? DETAIL_PAGES[root] : null;
}
