// Local testing only: fills the local database with sample listings, posts
// and applications. Run once with `npm run demo`. Everything goes through the
// same checked functions the app uses, signed in as the people involved, so
// each listing really is submitted by its owner and approved by a moderator.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key || !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
  console.error("Point .env.local at a local Supabase first. This never runs against anything else.");
  process.exit(1);
}

const ACADEMY = "00000000-0000-4000-9000-000000000001";
const FOUNDATION = "00000000-0000-4000-9000-000000000003";
const FOOTBALL = "Football (Soccer)";
const DAY = 86_400_000;
const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const at = (n, time) => `${day(n)}T${time}:00+05:30`;

async function person(name) {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: `${name}@local.test`, password: "sportfo-local" });
  if (error) throw new Error(`${name}: ${error.message}`);
  const check = (label, result) => {
    if (result.error) throw new Error(`${name}, ${label}: ${result.error.message}`);
    return result.data;
  };
  return {
    id: data.user.id,
    call: async (fn, args) => check(fn, await db.rpc(fn, args)),
    add: async (table, row) => check(table, await db.from(table).insert(row).select().single()),
    find: async (table, column, value) => check(table, await db.from(table).select("*").eq(column, value)),
  };
}

const [owner, athlete, athlete2, provider, sponsor, moderator] = await Promise.all(["owner", "athlete", "athlete2", "provider", "sponsor", "moderator"].map(person));

if ((await athlete.find("postings", "title", "Under-23 football trials")).length > 0) {
  console.log("The sample data is already there. To start again: npx supabase db reset");
  process.exit(0);
}

async function approve(entityId) {
  const [item] = await moderator.find("review_queue", "entity_id", entityId);
  await moderator.call("decide_review", { p_review_id: item.id, p_status: "approved" });
  return entityId;
}

async function posting(kind, details) {
  const base = { mode: "in_person", city: "Bengaluru", state: "Karnataka", sport: FOOTBALL, fee_amount: 0, deadline: day(21) };
  const { id } = await owner.call("save_posting", { p_org: ACADEMY, p_kind: kind, p_data: { ...base, ...details } });
  await owner.call("change_posting_status", { p_id: id, p_action: "submit" });
  return approve(id);
}

async function event(details, categories) {
  const [{ event_id: id }] = await owner.call("save_event", {
    p_org: ACADEMY, p_event: null, p_categories: categories,
    p_details: { city: "Bengaluru", state: "Karnataka", terms: "Take part at your own risk and follow the referee's and stewards' instructions.", eligibility: "Open to all registered players.", approval_mode: "auto", waitlist_enabled: true, ...details },
  });
  await owner.call("submit_event", { p_event: id });
  return approve(id);
}

const trial = await posting("opportunity", {
  title: "Under-23 football trials", type: "trial", venue: "Lakeside Ground 2", starts_on: day(30), openings: 25, min_age: 16, max_age: 23,
  description: "Two days of open trials for our under-23 squad. Coaches watch small-sided games on the first day and full matches on the second.",
  requirements: "Bring boots, shin guards and a photo ID. Players under 18 need a guardian's consent.",
});
await posting("opportunity", {
  title: "Coaching foundations weekend", type: "course", starts_on: day(35), ends_on: day(36), openings: 20, min_age: 18, fee_amount: 1500,
  description: "A practical weekend for new coaches: planning a session, working safely with young players and giving useful feedback.",
  requirements: "Anyone aged 18 or over who coaches or wants to start. No licence needed.",
});
await posting("opportunity", {
  title: "Residential football scholarship", type: "scholarship", starts_on: day(60), openings: 4, min_age: 14, max_age: 19,
  description: "Full tuition, coaching and accommodation for one season for players who couldn't otherwise afford to join the academy.",
  requirements: "Players with at least one season of school or club football.",
  support_details: "Covers tuition, hostel, kit and match travel.",
});
await posting("job", {
  title: "Assistant football coach", employment_type: "full_time", min_age: 21, min_experience: 2, salary_min: 30000, salary_max: 42000, salary_period: "month", openings: 1,
  description: "Help run daily sessions for our under-15 and under-17 squads, plan match days and keep each player's progress up to date.",
  requirements: "A recognised coaching licence and experience with young players.",
});
await posting("job", {
  title: "Match day operations intern", employment_type: "internship", min_age: 18, min_experience: 0, salary_min: 12000, salary_max: 12000, salary_period: "month", openings: 2,
  description: "Set up venues, welcome visiting teams and help referees on match days. A good first job in sport.",
  requirements: "Free on weekends and comfortable talking to people.",
});
console.log("Opportunities and jobs added");

const sevens = await event({
  title: "Lakeside Sevens", sport: FOOTBALL, summary: "A one-day seven-a-side tournament.", venue_name: "Lakeside Ground 1", address: "12 Lake Road",
  description: "Group matches in the morning and knockouts after lunch. Water, first aid and shade are provided.", rules: "Seven players a side, two halves of ten minutes.",
  starts_at: at(20, "08:00"), ends_at: at(20, "17:30"), registration_closes_at: at(16, "18:00"),
}, [{ name: "Open", capacity: 64 }, { name: "Under 18", max_age: 17, capacity: 40 }]);
await event({
  title: "Monsoon 10K", sport: "Marathon", summary: "A road run around the lake.", venue_name: "Lake Road start line",
  description: "A measured 10 km course on closed roads, with water every 2.5 km and a medal for every finisher.",
  starts_at: at(40, "06:00"), ends_at: at(40, "09:00"), registration_closes_at: at(33, "18:00"),
}, [{ name: "Women", gender: "female", min_age: 16, fee_inr: 400 }, { name: "Men", gender: "male", min_age: 16, fee_inr: 400 }]);
console.log("Events added");

const hours = [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: "09:00", end: "13:00" }));
for (const service of [
  {
    title: "Injury recovery sessions", category: "physiotherapy", mode: "both", price_inr: 1500, scope: "Assessment and a written recovery plan",
    description: "One-to-one sessions for athletes returning from injury, with exercises you can do at home between visits.",
  },
  {
    title: "Pre-season movement screening", category: "strength_conditioning", mode: "in_person", price_inr: 2500, scope: "A full movement screen and a report with priorities",
    description: "Find the weak links before the season starts. You leave with a short training plan built around your sport.",
  },
]) {
  const id = await provider.call("save_service", {
    p_id: null,
    p: {
      sports: [FOOTBALL], age_groups: ["13_17", "18_plus"], city: "Bengaluru", state: "Karnataka", price_unit: "session", duration_minutes: 60,
      cancellation_terms: "Free up to 24 hours before.", refund_terms: "Full refund if I cancel.", availability: hours, ...service,
    },
  });
  await provider.call("set_service_status", { p_id: id, p_status: "in_review" });
  await approve(id);
}
console.log("Services added");

const programme = await sponsor.call("save_support_programme", {
  p_id: null, p_org: FOUNDATION,
  p: {
    title: "Travel and kit fund", description: "Helps young footballers in Karnataka get to matches and replace worn-out kit.", need_categories: ["travel", "equipment"],
    sports: [FOOTBALL], states: ["Karnataka"], min_age: 10, max_age: 25, budget_inr: 200000, per_person_cap_inr: 20000,
    terms: "Spend the money on the approved need and share receipts within 60 days.", deadline: day(45),
  },
});
await sponsor.call("set_support_programme_status", { p_id: programme, p_status: "in_review" });
await approve(programme);
console.log("Support programme added");

const [{ slug: sevensSlug }] = await athlete.find("events", "id", sevens);
await athlete.add("sporting_records", { user_id: athlete.id, kind: "competition", title: "State league final", sport: FOOTBALL, level: "state", result: "Runner-up", location: "Mysuru", started_on: day(-120), visibility: "profile" });
await athlete.add("goals", { user_id: athlete.id, title: "Run 5 km in under 20 minutes", category: "performance", target_date: day(90), progress: 60 });
await athlete.call("create_post", { p_kind: "achievement", p_body: "Runner-up in the state league. Proud of this team, and back to training on Monday.", p_audience: "public" });
await athlete2.call("create_post", { p_kind: "update", p_body: "First full session after six weeks out. It feels good to be back on the pitch.", p_audience: "public" });
await owner.call("create_post", { p_kind: "update", p_body: "Registration is open for the Lakeside Sevens. Bring a team or come alone and we'll find you one.", p_audience: "public", p_org: ACADEMY, p_as_org: true, p_link_href: `/events/${sevensSlug}`, p_link_title: "Lakeside Sevens" });

await athlete.call("submit_application", { p_posting: trial, p_fields: ["sports"], p_documents: [], p_cover_note: "I play on the right wing and I'm free on both trial days.", p_consent: true });
const [open] = (await athlete.find("event_categories", "event_id", sevens)).filter((category) => category.name === "Open");
await athlete.call("register_for_event", { p_category: open.id, p_terms_version: 1 });
console.log("Posts, an application and an event registration added\nDone. Run `npm run login` and look around.");
