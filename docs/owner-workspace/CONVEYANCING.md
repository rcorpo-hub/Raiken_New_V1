# Unified conveyancing form and LiveSign setup

## Current workflow — 4 December 2026

The combined purchaser/vendor form runs directly inside the main website. It saves
all submitted answers and signatures encrypted in Supabase and creates one durable
LiveSign send job. One LiveSign customer is created for each person on the form.
Phone dial code is fixed to Australia (+61), including server-side validation.

The customer receives one Raikan submission-success receipt. LiveSign sends its
own identity link. Our worker does not send customer "sent to LiveSign" or
"verified" emails. Existing queued customer status emails are retired. Receipt
claims prevent repeated/concurrent form retries from sending another receipt;
an uncertain SMTP attempt is not blindly repeated. Detailed office notifications use the same submission mailer as the other forms; there is no second generic worker email.

The API create/start flow follows the supplied reference. Dhruvil confirmed the
account's separate operational process: customer provides identity data, account
holder approves in the LiveSign portal, then verification proceeds and successful
verification is charged. Website code does not add another approval/payment step.

## Manual dashboard results

Staff check the LiveSign portal and select each person's status in the submission
page, plus separate AML status/risk and a required note. Saving changes our dashboard
only. Overall identity status is verified only when every person is verified.

The authenticated RPC requires submission read/review permission, branch access
and MFA. Each save checks the case revision, updates people and matter atomically,
and records the actor, time, note and before/after values in case history/audit.
A stale editor receives a conflict instead of overwriting another staff update.
Answers, signatures, provider request IDs and send status are not changed by this.

There is no automatic verification polling and no callback URL/webhook secret.
The retired webhook path returns HTTP 410 and performs no work. Old sync jobs are
completed without provider reads; new sends do not schedule status checking.
No automatic invalid-contact alert has been added: that reference alert depended
on LiveSign callbacks, and its inclusion is still a business decision. Staff can
inspect contact/delivery problems in the LiveSign portal and follow up manually.

## LiveSign configuration

Use the existing private .env; never place keys in source or public variables.

- LIVESIGN_API_KEY: account API key.
- LIVESIGN_PARTNER_ID: supplied account Partner ID. If absent, the adapter tries
  the reference's lookup against recent envelopes; a new/empty account may still
  require its supplied Partner ID.
- LIVESIGN_MODE=disabled: explicit setup override. It wins even when keys exist.
  When ready for an agreed test, set live or remove the disabled override; the
  presence of the API key then enables the adapter. Do not enable casually while
  earlier send jobs are waiting.
- Defaults: production HTTPS LiveSign API, AMLWithVoi, VOI product 1 and
  Cen. Australia Standard Time. Product and billing settings follow the account.
- MAIL_TRANSPORT=capture keeps submission notifications out of real inboxes.
  Configure existing SMTP settings and select smtp when sends are authorised.
- All form mail uses MAIL_TRANSPORT and the sender's SMTP settings. Detailed
  conveyancing office mail goes only to admin@rcorpo.com, admin1@rcorpo.com and
  admin2@rcorpo.com. Legacy CONVEYANCING_EMAIL_ENABLED/FIRM_EMAIL settings are
  no longer used; generic LiveSign worker mail jobs are retired.

No NEXT_PUBLIC_APP_URL callback requirement and no LIVESIGN_WEBHOOK_SECRET.
The public website should still use HTTPS for customer data. Neither keys nor
real provider calls are needed for the offline regression tests.

## Durable sending and recovery

Acceptance and the send job commit in one transaction. Session IDs deduplicate
submissions. Creating/starting intentions and envelope IDs are saved before later
steps. Recovery searches exact partnerReference using the original query/take/
orderBy/orderDesc format. Multiple matches or uncertain starts require review;
never blindly reset a held request or create another paid envelope.

The intake response runs bounded send work after persistence. The existing
worker endpoint/CRON_SECRET can support LiveSign send retries if
required; it no longer retrieves verification results. No scheduler was activated
as part of this change. Automatic status polling is not required for manual entry.

## Database and delivery

Apply migrations through 20261204020000_isolated_conveyancing_test.sql. The new
migration adds staff-update metadata/revision and the protected manual-status RPC;
it retires pending sync and customer-status email jobs without deleting submissions.
Historical provider results stay stored; new manual updates are clearly labelled.
The original retired forms remain retired; other forms are unaffected.

The shared Supabase environment remains temporary development/testing. The final
client account/email ownership is not yet established. No GitHub push, deployment,
real LiveSign test or email send is implied by these local changes.

## Validation

- node tests/conveyancing-workflow.cjs: synthetic provider/worker/mail tests only.
- node --test tests/quote-tracking.test.mjs: in-memory PostgreSQL migration,
  permissions/MFA, manual-result transaction/history and existing tracking tests.
- node tests/form-rules-and-mail.cjs: existing form and email rendering checks.
- pnpm typecheck and pnpm build: TypeScript and production compilation.

Provider compatibility and inbox delivery still require the separately agreed
real test. SMTP acceptance alone is not proof of inbox delivery.

## Personal LiveSign test isolation

CONVEYANCING_TEST_MODE=true blocks all website SMTP, skips submission notification
emails, and disables the unscoped background worker. Intake-triggered send work
claims only the current submission's jobs. The test acceptance RPC atomically
sets suppress_notifications on the case; that marker survives retries and keeps
its customer/office notifications suppressed even after test mode is switched off.
Other pending submissions are not sent to LiveSign as part of this personal test.

The local test uses the existing supplied form's LiveSign API key and Partner ID,
not its Supabase/SMTP settings. Once the isolation migration/checks are ready,
LIVESIGN_MODE=live allows the user's own submit to create/start its request.
MAIL_TRANSPORT=capture stays in place until the sender setup is ready.
Only the user fills/submits personal test details. No account-level LiveSign
notification settings are changed; these controls govern our website's mail.

## Internal references and customer wording

Matter references remain in the database, dashboard, office emails and LiveSign
partnerReference for matching/recovery. They are omitted from the customer success
page, customer API response, conveyancing receipt subject/body, and the LiveSign
request name/description used in invitations. Other forms retain their existing
reference display. The change affects future requests/emails; previously sent
LiveSign invitations and existing provider requests are not edited or resent.

Dhruvil confirmed receipt of a LiveSign invitation during the personal test on
4 December 2026. This confirms the request/invitation path; completed identity/AML
verification and billing have not been independently tested in this session.

## Prepared email activation — sender pending

The user will provide the sending account later. See [Form email setup](FORM-EMAIL.md).
The detailed submission mailer handles office notifications and the simple customer
receipt. Every recipient has a unique delivery claim before SMTP and a captured,
accepted or failed record. No previous captured/test notification is replayed.
No SMTP credentials have been copied or real emails enabled by this preparation.
