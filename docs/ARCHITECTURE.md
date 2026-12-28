# Architecture

## Shape

```
Browser, or Android/iOS shell
        |
Next.js app (pages, server actions, two AI endpoints)
        |  the person's own session, never a service key
Supabase: sign-in, Postgres with row level security, private file storage
        |
SMS hook -> sms-gateway -> MSG91
```

- **Web app** (`src/`): one responsive React app for every role. Pages render on the server. Changes go through server actions in `src/features/<module>/actions.ts`.
- **Database** (`supabase/`): tables, access rules and workflows. A rule holds whichever way the data is reached, because it lives with the data.
- **Mobile shell** (`mobile/`): Capacitor. It opens the web app and adds push, links, files and connection handling.
- **SMS gateway** (`sms-gateway/`): sends one-time codes from a fixed address, which the SMS provider requires.

## Decision: Next.js and Supabase, not Spring Boot and Angular

**Status:** in use. The requirements document proposed React or Angular, a Java/Spring Boot modular monolith, an OIDC provider, PostgreSQL, object storage, Redis where justified and database search to begin with, and marks these as proposals for engineering to confirm.

**What we kept:** React, PostgreSQL, object storage, database search, a modular monolith and a Capacitor shell.

**What differs:** there is no separate Java service. Workflows are Postgres functions, called by the web app's server code.

**Why**
- Registration, sign-in and stories already ran on this stack with real accounts. A rewrite would have replaced working code and moved live data without adding a feature.
- The hardest requirement is who may see which record, across roles, organisations, guardians and consent. Row level security checks that on every query, so a forgotten check in a page doesn't expose a junior's record.
- One language, one repository and two hosted services suit a small team.

**What it costs**
- Business rules in SQL are less familiar to many developers than Java, and harder to debug.
- We depend on Supabase. The database is standard Postgres and can move. Sign-in and storage would need replacing.
- There is no public, versioned REST API for other companies. Supabase exposes one for the app, but it follows the schema and isn't a stable contract.
- There is no queue or worker. Work happens in the request, in a database trigger, or in an outbox table that a scheduled job has to read.

**Reconsider when** a partner needs a stable API, a job must run for minutes, one module needs to scale or deploy on its own, or a Java team takes over. A new service can then own that module against the same Postgres database while the web app stays as it is.

## How each proposed concern is met

| Concern | Today | Gap |
|---|---|---|
| Web | One responsive React app | |
| Wrapper | Capacitor 9, Android and iOS | Not yet built or tested on devices |
| API | Server actions and database functions | No versioned public API |
| Backend modules | One feature folder and one migration per module | |
| Identity | Supabase Auth, one-time code by SMS, rotating sessions in cookies | No enterprise sign-on; no second factor for staff |
| Contextual authorisation | Row level security plus checked functions, by role, organisation and consent | |
| Database | Postgres 17 | |
| Media | Private buckets, short-lived links, checks on type and size | No virus scanning |
| Cache | None needed yet | Coach's rate limit is counted per server instance, so it is approximate |
| Search | Postgres | Revisit if searches pass 500 ms |
| Events and queue | Triggers and a push outbox | The push sender isn't built |
| Hosting | Next.js host with a CDN, Supabase | |
| Security | Security headers, access rules, audit log | Web application firewall is a hosting setting |
| Observability | Structured error logs, `/api/health` | No metrics, tracing or alerts connected |

## Security headers

`src/lib/security-headers.ts` sets them for every response. The content policy limits scripts, connections and images to SportFo and its Supabase project, and blocks framing.

It still allows inline scripts, because Next.js needs them unless every response carries a one-time nonce. To remove that allowance, create the nonce in `src/proxy.ts`, as described in `node_modules/next/dist/docs` under Content Security Policy. Pages are already rendered per request, so it wouldn't cost caching.

## Offline

`public/sw.js` stores one page, `/offline`, and nothing else. Signed-in pages, API responses and documents are never cached, because phones are shared and access can be withdrawn.

## Usage figures

`src/lib/analytics` counts a short, fixed list of events. The database keeps one total per event, platform and day: no person, device, address or page. Browsers that ask not to be tracked aren't counted. This can't show funnels for individuals, which is deliberate on a service used by children. Registration and workflow figures come from the records themselves.
