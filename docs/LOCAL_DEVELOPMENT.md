# Local development

## You need

- Node 22.18 or newer
- Docker, running
- `psql`, for the database tests

## Start

```bash
npm ci
npx supabase start        # Postgres, sign-in and storage in Docker
cp .env.example .env.local
npm run dev
```

`supabase start` applies every file in `supabase/migrations`, then `supabase/seed.sql`. Copy the API URL and anon (publishable) key it prints into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Leave `GEMINI_API_KEY` unset unless you are working on Coach.

`npx supabase db reset` rebuilds the local database from scratch. **Never run it with `--linked`**: that erases the hosted database.

## Accounts

All are fictional and use the password `sportfo-local`.

| Email | Who | What they can do |
|---|---|---|
| admin@local.test | Asha Menon | Platform administrator |
| moderator@local.test | Sunita Das | Moderator, reviewer and support |
| athlete@local.test | Arjun Rao | Adult athlete |
| athlete2@local.test | Priya Reddy | Second adult athlete |
| junior@local.test | Diya Shetty | Under 18 |
| guardian@local.test | Kavita Shetty | Diya's verified guardian |
| owner@local.test | Rahul Nair | Owner of a verified organisation |
| coach@local.test | Meera Iyer | Coach there, and an assessor |
| scout@local.test | Vikram Singh | Scout |
| provider@local.test | Dr Neha Kulkarni | Sports professional |
| sponsor@local.test | Farhan Ali | Owner of a verified foundation |
| outsider@local.test | Karan Mehta | Owner of an organisation that isn't verified |

### Sign in as one of them

The app signs people in by text message, which doesn't work locally. This prints a line that signs a browser in instead. Run it from the project root:

```bash
node --env-file=.env.local --input-type=module -e '
import { createServerClient } from "@supabase/ssr";
const jar = [];
const db = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { cookies: { getAll: () => jar, setAll: (cookies) => jar.push(...cookies) } });
const { error } = await db.auth.signInWithPassword({ email: process.argv[1], password: "sportfo-local" });
if (error) throw error;
await new Promise((done) => setTimeout(done, 100));
console.log(jar.filter((c) => c.value).map((c) => `document.cookie="${c.name}=${c.value}; path=/"`).join(";") + `;location="/workspace"`);
' athlete@local.test
```

Paste the output into the browser console on http://localhost:3000. Use a separate browser profile for each person when you test two sides of a flow.

## Checks

```bash
npm run lint
npm run typecheck
npm test                    # logic, in src/**/*.test.ts
npm run test:db             # access rules and workflows, in supabase/tests
npm run test:db -- events   # one file
npm run build
```

The database tests act as the seeded accounts, so a rule is tested the way a real request meets it. Each file rolls back. They refuse to run against anything but a local database.

CI runs the same checks, plus the mobile shell's own (`mobile/README.md`).

## Change the database

1. `npx supabase migration new <name>` and write the SQL. Never edit a migration that has been deployed.
2. Turn on row level security for each new table, revoke everything from `anon` and `authenticated`, then grant only what is needed.
3. Put status changes, writes that affect other people and anything audited in a `security definer` function with `set search_path = ''` that checks the caller first.
4. Add tests, including someone who must be refused.
5. Apply it with `npx supabase migration up`, then regenerate types: `npx supabase gen types typescript --local --schema public > src/types/supabase.ts`

## Text and languages

New text goes in `src/i18n/modules/<module>.ts` and is used as `t("<module>Module.key")`. English is bundled; other languages load for the people who read in them, from `src/i18n/locales`. Missing translations fall back to English.

## Payments

Set `NEXT_PUBLIC_RAZORPAY_PAYMENT_LINK` and restart to see the payment step. Without it, fees are shown and nothing is collected.
