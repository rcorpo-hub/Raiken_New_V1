# Website form email setup

Background implementation is ready. The user will supply the sender account and
its SMTP credentials later; no sender address has been assumed or selected.

## Approved routing

| Submission | Detailed office email recipients |
| --- | --- |
| Conveyancing | admin@rcorpo.com, admin1@rcorpo.com, admin2@rcorpo.com |
| Other nine forms | r@rcorpo.com, office@rcorpo.com |

The office message includes the submitted information and supplied signature.
Uploaded documents are listed with protected workspace links; private documents
are not exposed through public download URLs. Customer receipts only acknowledge
submission; they exclude private answers, documents and signatures. Conveyancing
receipts hide the internal reference. LiveSign sends its own verification link.

Office selection does not change these approved recipient lists. Recipient lists
are fixed in server code and cannot be overridden by a submitted form field.

## Only missing inputs

Add these to the existing private `.env`, keeping it excluded from Git:

| Variable | Meaning |
| --- | --- |
| SMTP_HOST | Sender provider's outgoing mail server |
| SMTP_PORT | Usually 587 for STARTTLS or 465 for TLS; use the provider's value |
| SMTP_USER | Sender account's SMTP login |
| SMTP_PASS | Its password/app password; never paste this in chat |
| SMTP_FROM | Chosen sending address, optionally `Company name <address>` |

`SMTP_FROM` is required explicitly. No fallback company address is chosen for you.
Leave `CLIENT_MAIL_FROM` blank to send customer receipts from that same account.
The sender provider must permit the chosen From address. Supabase Auth, LiveSign
and the separate quote site keep their own sending configuration.

## Ready check and activation

From the project root:

```powershell
node scripts/form-email-setup.mjs
```

This reports missing variable names and configuration status. It makes no network
connection, sends no email, prints no credentials and changes no settings.

Once the private settings have been supplied:

```powershell
node scripts/form-email-setup.mjs --activate
```

Activation verifies the SMTP connection/authentication without sending a message.
Only after success does it set `MAIL_TRANSPORT=smtp` and
`CONVEYANCING_TEST_MODE=false` in the existing `.env`. It leaves all Supabase,
LiveSign and encryption settings intact. Missing/invalid credentials or failed
verification do not enable delivery. No second env file or credential copy is made.

Restart the local site to load the updated settings. Hosted deployment needs the
same private sender values and activation flags in its environment, followed by
redeployment. A local `.env` change does not configure Vercel or another host.
Hosted account access/configuration is still a separate deployment requirement.

## Delivery and duplicate prevention

Each office address and customer receipt is claimed separately before contacting
SMTP. Repeated/concurrent submissions do not resend an already claimed message.
One rejected recipient does not prevent the remaining approved deliveries.
Notification records distinguish captured, SMTP-accepted and failed attempts;
provider responses are reduced to safe error codes rather than raw credential
or connection text. SMTP acceptance is not a guarantee of inbox delivery.

Previous personal test cases keep their permanent suppression flag. Captured
notifications are not replayed during activation. Uncertain SMTP attempts are
not automatically retried, avoiding duplicate delivery; review them before an
explicit resend. Generic LiveSign-worker notification jobs are retired, so they
cannot create a second office message or use another recipient list.

The protected settings page shows sender readiness without displaying credentials.
No SMTP/office test email has been sent during preparation. After the sender is
configured, verify inbox delivery with an approved form submission.

## Offline checks

```powershell
node tests/form-email-workflow.cjs
node --test tests/form-mail-setup.test.mjs
```

These use mock SMTP and in-memory data only. They cover all ten forms, approved
recipients, complete office content, private customer receipts, repeated/concurrent
requests, captured/test suppression, per-recipient failures, TLS configuration
and activation success/failure without sending a real message.
