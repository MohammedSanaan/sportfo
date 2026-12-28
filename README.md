# SportFo

A sports community platform: verified sporting profiles, guardian consent for juniors, organisations, opportunities, jobs, events, talent search, professional services, sponsorship and messaging. One web app serves every role, and a thin Android and iOS shell opens the same app on phones.

Built with Next.js 16, React, Tailwind CSS 4 and Supabase.

## Start

You need Node 22.18+ and Docker.

```bash
npm ci
npx supabase start
cp .env.example .env.local   # add the URL and key that command printed
npm run dev
```

Open http://localhost:3000. [Local development](docs/LOCAL_DEVELOPMENT.md) has the sample accounts and how to sign in as them.

## Commands

| | |
|---|---|
| `npm run dev` | Development server |
| `npm run build`, `npm start` | Production build and server |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm test` | Unit tests |
| `npm run test:db` | Access rule and workflow tests, on a local database only |

## Settings

`.env.example` explains every setting. Only the two Supabase values are required. Two matter most in production:

- `NEXT_PUBLIC_AUTH_MODE` must stay unset. `demo` turns off phone verification.
- `NEXT_PUBLIC_RAZORPAY_PAYMENT_LINK` opens payments. Until it is set, fees are shown but not collected.

## Where things are

```
src/app            routes: public pages, /workspace for members, /admin for staff
src/features       one folder per module: components, server actions, logic and tests
src/components     shared layout and interface parts
src/lib            access checks, dates, money, storage, security headers
src/i18n           text and translations
supabase           migrations, access rule tests, local sample data, SMS hook
sms-gateway        small service that sends one-time codes
mobile             Android and iOS shell
docs               guides
```

## Read next

- [Architecture](docs/ARCHITECTURE.md): how it fits together, and why this stack
- [Runbook](docs/RUNBOOK.md): deploying, backups, incidents, moderation
- [Requirements checklist](docs/PRD_TRACEABILITY.md): what is done, partly done and where
- [Open decisions](docs/OPEN_DECISIONS.md): what still needs an owner
- [Mobile app](mobile/README.md): building and releasing the shell

Before writing code, read `AGENTS.md`: this version of Next.js differs from older ones.
