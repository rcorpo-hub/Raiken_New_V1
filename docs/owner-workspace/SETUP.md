> **Form email preparation — 7 December 2026:** All ten forms use the fixed
> three-address conveyancing and two-address general recipient lists. Only the
> chosen sender/SMTP settings remain pending. Follow [Form email setup](FORM-EMAIL.md)
> to check and activate them; no legacy FIRM_EMAIL or separate conveyancing mail
> flag is needed. Old personal test submissions remain suppressed.

> **LiveSign update — 4 December 2026:** Staff now record identity/AML results
> manually. No callback URL/webhook secret or automatic verification polling is
> used. Apply the manual-status migration and follow [Conveyancing setup](CONVEYANCING.md)
> instead of older callback/polling instructions below. Keep the disabled override
> while preparing real credentials; no real LiveSign test has been run.

# Owner workspace setup

Clarification, 4 December 2026: the combined Supabase project is temporary for
development/testing. Final client Supabase ownership and official email setup are
still pending. Earlier “owner project” wording identifies the shared quote project
used for the integration; it does not establish final production ownership.

For the completed shared owner-project migration and quote lead dashboard, follow
[Shared quote and main website](LEAD-TRACKING.md). The main checkout now uses the
owner project, and its personal Supabase credentials have been removed. Required
schema, forms, content and private storage checks pass. First-owner login setup,
hosted deployment and end-to-end acceptance remain. The older hosted-state notes
below describe the former personal development project.

Updated 2 December 2026. The application uses hosted Supabase. Its former laptop-only Docker database, synthetic accounts, integration fixtures and preview launcher have been removed. No Docker service is needed for the current setup.

## Current hosted state

The user applied the two-form removal SQL in Supabase SQL Editor and received a success result. Read-only verification confirms 10 published/versioned form registrations, 8 content records, two private storage buckets and no submissions or conveyancing cases. The schema contains 50 application tables. Migration 14 is included in source; its ledger row is written atomically by the applied SQL script. There are no client submissions, customers, conveyancing cases or owner accounts yet. Local cleanup does not alter hosted records.

The approved forms are 4 Personal, 4 Business (2 Company and 2 Trust), 1 combined Conveyancing at `/nc`, and 1 Appointment booking. The separate purchaser/vendor pages are retired. Contact details are at `/contact-us`. Monthly newsletters are website posts, not subscriber emails.

## Private configuration

The current private credentials are in `.env` in this checkout. That file is ignored by Git and must stay private. Next.js loads `.env` automatically; setup commands explicitly load the same file. Do not replace its encryption key or reuse the removed local test credentials.

For a new environment, use `example.env` as a variable-name template. Required settings include the matching Supabase project URL and public key, a server-only service-role/secret key, the existing encryption key for that database, and the exact application and public site origins. Never expose a server secret through a `NEXT_PUBLIC_` variable.

For local development or a local production preview, use the same private `.env` with `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000` and open exactly `http://127.0.0.1:3000`. The scheme, hostname and port must match: `localhost` is a different origin from `127.0.0.1`. If you prefer `localhost`, change the setting and browser URL together. Keep `NEXT_PUBLIC_SITE_URL` at the public canonical website URL. Set the actual HTTPS application origin separately in Vercel. Restart development after an origin change; rebuild before `pnpm start`, because the public app URL is included at build time. Actions use the hosted project, so choose test data deliberately. Do not create another env file or replace the saved encryption key.

## Existing project: apply the two-form removal

This upgrade has already been applied to the current project; do not rerun it. For another project still on migrations 1–13, run the entire `supabase/setup/remove-two-personal-forms.sql` in that project's SQL Editor once. It removes New Client Questionnaire and Rideshare / Taxi GST definitions, records migration 14 and prevents republishing retired slugs. It refuses to erase submitted records. Do not run the fresh-only setup bundle on this configured project. The application already blocks their pages, submission endpoints, directory and sitemap even before this database upgrade.

## Applying schema to a fresh project

Keep all files in `supabase/migrations/`. Apply them in timestamp order using a linked Supabase CLI project as described in [the handover](DEPLOYMENT-HANDOVER.md). Alternatively, for a genuinely fresh project only, run the complete `supabase/setup/hosted-first-run.sql` in its SQL Editor. It applies the fourteen migrations and migration history in one transaction and refuses a project with existing public tables. Do not rerun it on the already configured project, reset that project, or delete migration history.

The optional `supabase/setup/conveyancing-scheduler.sql` is a separate integration setup step; it is not enabled by the seed.

## Initial content and configuration checks

```powershell
node --env-file=.env scripts/seed-workspace.mjs
node --env-file=.env scripts/check-workspace-config.mjs
```

The seed preserves existing content and creates no client records or users. It initializes 9 legacy registrations plus the migration-created combined conveyancing form, 8 content records and private `quarantine-uploads` / `verified-documents` buckets. These are required application records, not test fixtures. Do not rerun the seed to overwrite owner edits. The configuration check is read-only and is not full acceptance testing.

## Auth, Vercel and first owner — remaining steps

1. Keep the email/password provider enabled and disable public signups. Configure TOTP/MFA. Set Supabase Auth Site URL to `https://raiken-new-v1.vercel.app` and allow the exact `https://raiken-new-v1.vercel.app/auth/confirm` callback. Confirm these settings in the dashboard; migrations do not configure hosted Auth settings.
2. Set the matching environment values on the correct Vercel project and redeploy. Keep `LIVESIGN_MODE=disabled` and `CONVEYANCING_EMAIL_ENABLED=false` until real sends are explicitly authorized. Public variables require a rebuild. Saving credentials on this PC does not update Vercel.
3. Provision the first owner's email/password privately through Supabase Auth only after the previous steps. After confirming the exact account in Supabase Auth, run `node --env-file=.env scripts/bootstrap-owner.mjs --email=OWNER_EMAIL` locally, replacing the placeholder with that account's email. The helper looks up the confirmed account; it does not create users or send email. Do not place a password in Git, chat or command-line arguments. Keep owner credentials and recovery information in approved private storage.
4. Sign in at `/admin/login`, enroll an authenticator and verify MFA. Private records require an AAL2 session. Test owner access, staff permission boundaries, sign-out and recovery on the intended hosted environment.
5. Check Information and blog draft/publish behavior on the live Vercel website with temporary wording and restoration. Do not treat a successful local build as this acceptance check.

## Retained checks

```powershell
pnpm test:answers
pnpm typecheck
pnpm build
```

The answer-rendering regression test needs no database, accounts, browser downloads or Docker. Historical browser/database verification is described in [VERIFICATION.md](VERIFICATION.md); its fixture scripts and local data were deliberately removed. Never redirect an old fixture suite to hosted Supabase.

## Content publishing and remaining launch work

Website content supports draft/publish wording, team/contact/footer regions, static Information guides and blog/news posts with Taxation/Conveyancing topics and optional monthly editions. Save draft remains private; Publish updates the public page/listing. The client-approved Original blue / purple theme is permanent; Only the approved blue/purple brand is supported.

Before real client intake, verify backup/encryption-key recovery and owner recovery, approve legal/retention wording and decide on any legacy import. A quarantine scanning pipeline is still needed for real attachments. The managed form editor does not implement all conditional/repeatable/signature/calculation/upload behaviors of the dedicated legacy forms. Appointment requests do not reserve calendar slots. See the handover and conveyancing guide for integration delivery/scheduler acceptance.
