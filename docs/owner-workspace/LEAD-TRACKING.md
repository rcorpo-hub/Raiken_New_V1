# Shared quote and main website

## Ownership clarification — 4 December 2026

The currently combined Supabase project is a **temporary development/testing
environment**. The final client-controlled Supabase account/project and official
email/Gmail setup are still pending. Earlier references to the “owner project”
mean the existing quote project we combined into, not confirmed final production
ownership. Continue development in this shared environment; move or transfer the
combined setup together when the final destination is confirmed. That future move
still requires verification of database, Auth, storage, environment and email
settings. Do not assume an environment-key change alone transfers everything.

The first website admin login is a testing login until final details are agreed.
Its email does not automatically change SMTP sender, Reply-To or notification
recipients. Delivery/LiveSign/tracking activation remain separate controlled steps.

## Verified state — 4 December 2026

The owner project migration and local environment switch are complete: 17 migration
records, 10 published forms, 8 published content records and private document
buckets matching the existing 10 MB upload rules. The original quote-table rows
match their pre-migration backup. Both local checkouts now use the same owner
project. Personal Supabase values and temporary migration inputs have been removed
from the main `.env`; its application encryption key was preserved.

The first owner dashboard login still needs the user's chosen email/password.
Put them privately into `OWNER_BOOTSTRAP_EMAIL` and `OWNER_BOOTSTRAP_PASSWORD`
(14–128 characters for the password), then run:

```powershell
node --env-file=.env scripts/bootstrap-owner.mjs --create-from-env
```

That explicit mode creates the chosen account through the Admin SDK, grants the
first-owner role, sends no email and removes those temporary inputs after success.
It refuses to replace a different existing owner or reset an existing password.
The owner then signs in and enrolls an authenticator themselves. Normal
`--email=...` mode still grants an already-confirmed existing account only.

Real delivery, LiveSign and automatic reminders remain disabled. Tracking remains
off in the quote environment until controlled end-to-end testing/launch. The live
hosting environment and deployment have not been changed; local `.env` changes
do not update Vercel/SiteGround. No Git push was performed.

The approved architecture uses one client-owned Supabase project. The quote site
is a separate React/Vite + Node application; the main website is Next.js. Both
connect to this database. The main website's `supabase/migrations` directory now
includes the two unchanged quote-delivery baselines and the tracking extension.
Optional quote-project Vapi/browser-agent resources remain separate existing
resources; this setup must not reset their tables or policies.

## Current implementation and activation

The code supports per-enquiry attribution links, automatic conversion after a
linked intake is accepted, and `/admin/leads` with stage/service/reference/due
filters, totals, staff assignments, private notes, dates and history. Family
transfer and other service conversions are explicitly recorded by staff. New
enquiries remain separate even with identical contact details. Technical retries
reuse the original enquiry. Manual and intake-based conversions are distinguished.

For another setup, adding code alone does not migrate its database. The owner's
Session Pooler database URI and matching publishable key are required before
activation. Keep them in the main checkout's existing ignored
`.env`, using `SHARED_SUPABASE_DB_URL` and
`SHARED_SUPABASE_PUBLISHABLE_KEY`. Set `QUOTE_PROJECT_PATH` to the supplied quote
checkout. No secrets belong in this document or in Git.

Run from the main website checkout:

```powershell
node scripts/shared-project.mjs check
node scripts/shared-project.mjs apply
node scripts/shared-project.mjs activate
node --env-file=.env scripts/seed-workspace.mjs
node --env-file=.env scripts/check-workspace-config.mjs
```

`check` is read-only. `apply` checks project identity, table/function compatibility
and migration history, saves an ignored private quote snapshot and the replaced
function definitions, then applies additive migrations in one transaction. It
adopts the existing quote baseline instead of replaying it, preserves unrelated
app permissions, and refuses uncertain collisions/custom quote-save functions.
An SQL failure rolls back the migration transaction. Do not use a database reset
or the old fresh-only SQL bundle on the owner's existing quote project. Migration
17's table-security loop is now explicitly limited to main-site table names for
fresh installations; already-applied main-site migrations are not rerun.

The migration client uses Supabase's published public CA certificate with strict
certificate and hostname validation. Its provenance is in `scripts/certs/README.md`.
No system trust-store or SSL-enforcement setting was weakened.

`activate` verifies the browser key and migration version, updates only relevant
main-site environment settings and preserves its encryption key. It forces capture
mail and disabled LiveSign. It replaces personal Supabase values with the owner's
values and removes legacy duplicate credentials, local test flags and temporary
`SHARED_*` / `QUOTE_PROJECT_PATH` inputs. Later checks use the final owner settings
from that same `.env`. The seed creates required form definitions, initial
website content and private storage buckets; no sample customers, submissions or
Auth users are imported. The old personal project is not deleted or reset.

Configure the owner Auth account, allowed redirect URLs, MFA and signup settings
as described in `SETUP.md`. Existing quote-project Auth configuration must be
reviewed before changing it. Credentials in `.env` do not update hosted settings.
Restart/rebuild both apps after environment changes.

## Quote application settings

The supplied quote application reads:

- `MAIN_APP_URL`: the exact main-site origin (local while testing; final HTTPS
  origin at launch).
- `LEAD_TRACKING_ENABLED`: false until shared migrations, URLs and both deployed
  apps have been tested. Turning it on counts **new** enquiries only.
- `LEAD_TOKEN_SECRET`: a private random value of at least 32 characters; keep it
  stable after activation so retry-generated links stay consistent.

The same attribution-only URL is included in the quote email, first SMS and
on-screen continuation for buying/selling/both. Family-transfer and other-service
enquiries enter the dashboard without being sent through the purchaser/vendor
intake. Existing quote attachments and Reply-To routing remain in place. Existing
queued messages are not rewritten or resent. The development quote checkout has
email, SMS, worker and Vapi switches disabled; enable real delivery only for an
explicitly arranged test or launch.

The main `/r/TOKEN` route sets a scoped HttpOnly attribution cookie and redirects
to a clean `/nc` URL. Visiting a link never converts a lead. Attribution binds on
the owned session POST; the token cannot read saved answers. A different valid
enquiry link starts a separate draft rather than crediting an existing enquiry.
Successful intake acceptance converts in the same database transaction, regardless
of subsequent SMTP/LiveSign results. Later intakes do not count the same lead twice.
Following a forwarded link attributes to that enquiry; there is no automatic
email/name-based attribution for direct visits.

## Staff follow-up and reminder scope

Owner receives `leads.read` and `leads.manage`; staff need explicit grants and MFA.
Lead access is global to the quote funnel, independent of office-scoped submission
access. It does not grant permission to read underlying intake answers. Server
keys bypass RLS, so keep both applications' secrets private and audit privileged
routes. Token hashes, delivery payloads and broad lead access tokens are excluded
from the staff projection. Stage changes require a note and retain actor/time.

Staff can assign follow-ups, record a due date, pause follow-ups and mark manual
services converted/not converted. Automatic reminder emails remain unimplemented
and disabled pending the owner's timing/content decision. This dashboard does not
automatically read email replies or upload Google Ads conversions/spend. UTM
source/campaign already captured by the quote app is displayed as supplied.

## Validation and release

```powershell
pnpm test:leads
pnpm typecheck
pnpm build
```

SQL tests run in memory without Docker, using synthetic fixtures and mocked Auth
claims. They verify the full migration chain against an existing quote schema,
preservation of unrelated policies, atomic conversion/rollback, manual conversion,
retry behaviour, RLS, MFA and sensitive-column restrictions. Route tests mock the
database and confirm cookie/token/draft boundaries. These do not replace hosted
owner/staff JWT, storage/upload, CMS publishing or delivery acceptance tests.

The quote/form/delivery test group passed 44 tests, and the main shared-schema
suite passed 9 tests plus isolated route tests. Both applications compiled.
A broader quote run also exposed failures in its optional Vapi tests (calling
windows, call scheduling/payload expectations and call-queue assertions). Those
modules are outside this tracking change and remain disabled; do not describe the
entire quote repository's test suite as passing or enable Vapi on this evidence.

Before SiteGround launch, configure each app's build/start settings, private
environment and HTTPS domains, review Node/runtime/scheduler availability in the
client's account, and perform controlled end-to-end tests. A Git push, hosted
deployment, real message delivery and LiveSign test are separate explicit actions.
