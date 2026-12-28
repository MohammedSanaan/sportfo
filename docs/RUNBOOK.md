# Runbook

Fill in before launch: who is on call, how to reach them, and links to the hosting, Supabase, SMS and error-log dashboards.

## Deploy

1. CI is green on the commit.
2. **Back up the database**, then list what will run: `npx supabase db push --dry-run`.
3. `npx supabase db push`. Migrations go first: they add to the schema, so the running version keeps working.
4. Deploy the web app.
5. Check `/api/health` answers `{"status":"ok"}`. Sign in, open the workspace, a listing and a private document.

The first release of the platform modules adds a large set of migrations. Rehearse it on a copy of production data first.

### Settings production must have

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_AUTH_MODE` **unset**. `demo` skips phone verification.
- `NEXT_PUBLIC_DASHBOARD_DEMO_DATA` unset.
- `NEXT_PUBLIC_SUPPORT_EMAIL` and `NEXT_PUBLIC_GRIEVANCE_EMAIL`, both read by someone
- `NEXT_PUBLIC_RAZORPAY_PAYMENT_LINK` when payments open

`NEXT_PUBLIC_` values are fixed at build time, so redeploy after changing one. `.env.example` lists the rest. The SMS gateway has its own guide in `sms-gateway/README.md`.

In Supabase, turn on the `pg_cron` extension before the migrations run. Verifications then expire daily; without it they expire only when a reviewer opens the queue.

## Roll back

- **Web app:** promote the previous deployment.
- **Database:** write a new migration that undoes the change. Don't delete columns or tables to roll back; the data goes with them.
- **One module:** Admin > Settings has a switch for each. After using one, check that the module really is closed to members, because not every page may read the switch.

## Back up and restore

Turn on daily backups and point-in-time recovery in Supabase. Database backups **don't include uploaded files**; copy the storage buckets separately.

Test a restore every quarter into a new project: restore, apply newer migrations, point a preview deployment at it, sign in, and open a document. Write down how long it took. No recovery targets are agreed yet (`docs/OPEN_DECISIONS.md`).

## Incidents

1. Write down when it started and who is leading.
2. Contain it: roll back, switch off the module, or suspend the account.
3. Find the cause. Server errors are logged as JSON with the route and a digest. The same digest appears on the member's error page. Phone numbers, emails and tokens are removed from the logs.
4. Fix, check, and tell the people affected.
5. Within a week, write what happened and what will change.

| Sign | Look at |
|---|---|
| `/api/health` answers 503 | Supabase status, then database connections |
| Nobody can sign in | SMS gateway `/health`, SMS balance, Supabase Auth logs |
| "You don't have permission" for many people | The latest migration's grants and policies |
| Pages load without styles or data | Browser console for a blocked address; `src/lib/security-headers.ts` |
| Coach doesn't answer | The AI key and its quota. The rest of SportFo doesn't depend on it |

**Personal data exposed:** contain it, keep the logs, and call the privacy lead at once. The law may set a short deadline for telling the authority and the people affected. Admin > Audit shows who opened or exported what.

**A leaked key:** create the new one, deploy it, then revoke the old one. Search the logs for use of it.

## Safety and moderation

Work in this order each day.

1. **Admin > Reports.** Safeguarding first. If a child may be in danger, call the emergency services or the child helpline before anything else, then tell the safeguarding lead. Don't contact the person reported.
2. **Admin > Verification.** Compare the claim with the evidence. Give a reason the member can act on. You can't decide a request you are involved in.
3. **Admin > Review.** Listings waiting to be published.
4. **Admin > Support.** Account, correction and deletion requests.

An appeal goes to someone who didn't make the first decision.

## Staff access

An administrator grants roles in Admin > Roles, with a reason and, where possible, an end date. Review the list monthly and on the day someone leaves.

The first administrator is set in the Supabase SQL editor by the project owner:

```sql
update public.sportfo_users set is_admin = true where sportfo_id = 'THEIR-SPORTFO-ID';
```

## Every month

- Read `npm audit --omit=dev` and update what it lists.
- Check overdue reports, verifications and requests.
- Check SMS, AI, database and storage use against their limits.
