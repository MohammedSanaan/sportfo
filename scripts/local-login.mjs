// Local testing only: a page to sign in as one of the seeded people without
// a text message. Run `npm run login` next to `npm run dev`. Works because
// cookies on localhost are shared between ports.
import { createServer } from "node:http";
import { createServerClient } from "@supabase/ssr";

const APP = process.env.APP_ORIGIN ?? "http://localhost:3000";
const PORT = 3333;
const PASSWORD = "sportfo-local"; // from supabase/seed.sql
const PEOPLE = [
  ["athlete", "Arjun Rao", "Adult athlete"],
  ["athlete2", "Priya Reddy", "Second adult athlete"],
  ["junior", "Diya Shetty", "Athlete under 18"],
  ["guardian", "Kavita Shetty", "Diya's verified guardian"],
  ["owner", "Rahul Nair", "Owner of a verified academy"],
  ["coach", "Meera Iyer", "Coach and assessor"],
  ["scout", "Vikram Singh", "Scout"],
  ["provider", "Dr Neha Kulkarni", "Sports professional"],
  ["sponsor", "Farhan Ali", "Owner of a verified foundation"],
  ["outsider", "Karan Mehta", "Owner of an organisation that isn't verified"],
  ["moderator", "Sunita Das", "Moderator, reviewer and support"],
  ["admin", "Asha Menon", "Platform administrator"],
];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local first.");
  process.exit(1);
}
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
  console.error("This only works with a local database. .env.local points somewhere else.");
  process.exit(1);
}

async function signIn(who) {
  const jar = new Map();
  let saved;
  const written = new Promise((resolve) => (saved = resolve));
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) jar.set(name, value);
        saved();
      },
    },
  });
  const { error } = await db.auth.signInWithPassword({ email: `${who}@local.test`, password: PASSWORD });
  if (error) throw error;
  await written;
  return jar;
}

const page = (body) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Local sign-in</title><style>body{font:16px/1.5 system-ui;max-width:34rem;margin:3rem auto;padding:0 1rem;color:#0f172a}
a{display:block;padding:.75rem 0;border-bottom:1px solid #e2e8f0;color:inherit;text-decoration:none}a:hover b{color:#1d4ed8}span{color:#475569;display:block}</style>${body}</html>`;

createServer(async (request, response) => {
  const who = new URL(request.url, `http://localhost:${PORT}`).pathname.slice(1);
  const html = (status, body) => response.writeHead(status, { "Content-Type": "text/html; charset=utf-8" }).end(page(body));
  if (!who) {
    return html(200, `<h1>Sign in as</h1>${PEOPLE.map(([id, name, role]) => `<a href="/${id}"><b>${name}</b><span>${role}</span></a>`).join("")}`);
  }
  if (!PEOPLE.some(([id]) => id === who)) return html(404, "<h1>Not found</h1>");
  try {
    const jar = await signIn(who);
    // Clear leftovers first: a longer earlier session can span more cookies.
    const old = (request.headers.cookie ?? "").split(";").map((part) => part.split("=")[0].trim()).filter((name) => name.startsWith("sb-") && !jar.get(name));
    const cookies = [
      ...old.map((name) => `${name}=; Path=/; Max-Age=0`),
      ...[...jar].filter(([, value]) => value).map(([name, value]) => `${name}=${value}; Path=/; SameSite=Lax`),
    ];
    response.writeHead(302, { "Set-Cookie": cookies, Location: `${APP}/workspace` }).end();
  } catch (error) {
    console.error(error);
    html(500, "<h1>Couldn't sign in</h1><p>Check that the local database is running: <code>npx supabase status</code></p>");
  }
}).listen(PORT, "localhost", () => console.log(`Open http://localhost:${PORT} and choose who to sign in as.`));
