# Owner workspace verification

## Local conveyancing origin correction — 3 December 2026

The local production preview at `http://127.0.0.1:3000` was built with `NEXT_PUBLIC_APP_URL` set to the live application origin. The real session POST returned 403 with the same-origin error before any session could be created. Earlier presentation-only tests intercepted draft APIs and therefore did not validate that configuration boundary.

Corrected only `NEXT_PUBLIC_APP_URL` in the ignored private `.env` to match the local browser origin; credentials, encryption key, canonical site URL and disabled provider/email settings were retained. Rebuilt and restarted the production preview because Next.js includes public environment values at build time. The example env and setup instructions now use the same explicit loopback origin and explain hostname/port matching and separate Vercel configuration. The configuration checker permits a local HTTP application origin with hosted Supabase outside Vercel; it rejects loopback application origins on Vercel, nonlocal HTTP origins and lookalike loopback hosts. The application's strict `checkOrigin` implementation was not changed.

Executed checks: configuration/schema/offices/private-storage checks passed read-only; three negative configuration scenarios were rejected; production build/TypeScript and whitespace passed. A fresh browser context exercised the actual session route without mocks: POST 200, encrypted blank-draft PATCH 200, and reload restored the same session. Missing and foreign Origin requests still returned 403. The browser showed the setup screen with no errors. Only the freshly created blank test draft was deleted by its returned ID with a guard against submitted records. No existing draft/submission was changed, no personal details entered, and no final intake/provider request or email was sent. LiveSign remains disabled. Local production preview is running on port 3000; no commit, push or Vercel setting change.

## Unnumbered forms and permanent blue sources — 3 December 2026

Removed the total-step counter and progress bar from the shared public form renderer and conveyancing. Section headings, Back/Next, final review, validation and retained answers remain. Deleted the unused conveyancing progress component/helper/styles; participant identity and buying/selling metadata still appear where needed.

Replaced legacy brand aliases with `--brand-accent`, `--brand-accent-dark` and `button-primary`; blue/cyan is the base public, dashboard and conveyancing accent. Removed conditional palette attributes/selectors, fallback pigment styling and image hue filters. Header/footer/owner sign-in use the original cyan logo. The three service illustrations now have blue source files with transparent alpha; a small blue SVG supplies the underline. Legacy image-based CTA callers use blue HTML actions. All static image references resolve. Repository text scans found no retired palette names, colour filters or form progress markup in the active source. Error and warning status semantics remain separate from branding.

Verified all nine standard forms in the browser: no count/bar, one section at a time, Back/Next and retained answers. Purchaser and vendor flows with three synthetic people each reached review with no progress display; all draft/submit APIs were intercepted. Desktop/mobile homepage checks exercised all three blue illustrations, verified no image filters, original cyan logo, and no horizontal overflow. Information page and owner sign-in branding checks passed. Existing form-step and answer regressions, TypeScript, whitespace and the production webpack build passed. Temporary browser writes were mocked; no hosted records, real intake/provider requests, emails, environment edits, database changes, Git commit or push occurred.

Twelve obsolete artwork/CTA files and 81 superseded design-reference files were removed after checking active references and verifying a local recovery archive by SHA-256. The archive and its manifest are ignored diagnostics and are not shipped. Automatic review initially rejected the combined broad cleanup; the completed safer cleanup used individually verified files and recoverable copies. Current blue asset provenance is in [blue brand assets](../design/BLUE-BRAND.md); current design notes replace the retired experiment instructions. Security/backend documentation remains.

## Guided public forms — 3 December 2026

All nine standard form renderers (including appointment and rental) and the managed renderer used by owner-created forms now use `SteppedForm`. Questions are shown in sections of up to four, with a progress indicator, Back/Next and a final expandable answer review. Original controlled fields, constraints, field keys, version context, idempotency, rental calculations and submission handlers are retained. Native validation is performed per visible step and checked across all steps before final submission. Managed server field errors return to the affected section. Answers stay in component memory while navigating; standard forms do not promise browser-refresh recovery or store answers in localStorage.

Conveyancing retains its secure draft/submission workflow. Each person now has personal, contact, address and residency/occupation screens. Property address and conditional stamp-duty contract questions have their own screens, with corresponding error ownership and progress updates. No LiveSign, notification, backend, environment or database contract was changed. Rental totals remain available in an expandable panel above the form.

Executed validation: `node tests/form-steps.cjs`, existing `node tests/submission-answers.cjs`, TypeScript, production webpack build and whitespace checks. The new regression checks preserve every original native control/constraint across nine legacy renderers and the managed renderer, including radio groups, single-question sections, repeated people and conditional stamp-duty error ownership. Browser checks completed all nine standard forms and a temporary managed-form fixture through intercepted final submissions, verifying Back retention, required validation, original answer keys, version/idempotency metadata and computed rental totals. A managed error/retry check verified email validation, multiline Enter, error-to-section focus, answer retention and single submission on double-click. Purchaser and vendor navigation reached review for three synthetic people each; draft saves and intake writes were intercepted.

Sixteen responsive checks covered standard, rental, appointment and managed forms at 390, 768, 1366 and 2560px: no horizontal overflow, at most four question groups per standard screen and 46px Next targets. Screenshots were inspected. Small screens and final review may still need some scrolling; the full long form is no longer displayed at once. Browser checks used synthetic inputs only, with all submission/draft APIs mocked; no hosted records, LiveSign requests or emails were generated. The temporary preview route was removed, including its stale generated development type file. Diagnostics remain ignored. No Git commit or push was made.

Pattern references: [W3C multi-page forms](https://www.w3.org/WAI/tutorials/forms/multi-page/) and [GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/).

## Our People spacing and filters — 3 December 2026

The first contact card starts below the complete hero on shorter side-by-side layouts, avoiding a half-visible card at initial load. Removed the role pills and Everyone filter; all five team members and text search remain. TypeScript, whitespace and six browser checks at 390–2560px passed, including clear/no-match reset and no horizontal overflow. Changes are scoped to the People page and its directory.


## Next-step copy correction — 3 December 2026

Retain the homepage's “A simple next step” heading and supporting text. Only its duplicate enquiry button is removed; the header enquiry remains available. The earlier whole-section removal was corrected. Browser checks at 1536/2560/390px, TypeScript and whitespace passed, with no button/link in the restored section and no overflow. Existing CMS next-step copy is used again.


## Approved permanent blue branding — 3 December 2026

Production build/TypeScript and 12 browser checks passed: six public routes, fresh/saved colour preferences, four responsive widths, three service images, navigation tint and mobile-menu Escape behavior. No browser page errors. A separate mobile background rule was corrected after the first check identified its override. No real form or verification request was submitted.

The client approved Original blue / purple as the only public website theme. The public layout now renders the permanent blue brand on the server, ignores former colour-preview cookies, and no longer includes the colour switcher or its client component. The approved palette is maintained in `brand-theme.css`. Desktop navigation and the mobile menu share a very pale blue/lilac wash, matching the soft service illustration backdrop. Earlier two-theme results below are historical; all further design work uses the approved blue theme.


## Client-approved form and environment update — 2 December 2026

Validation passed: retained answer regression, TypeScript, production webpack build loading only `.env`, private configuration check and actual HTTP checks against a temporary production server. Both removed page URLs, `/apply` aliases and submission endpoints returned 404. General/Personal directories and sitemap exclude the removed slugs; appointment and conveyancing pages returned 200. Hosted submissions and conveyancing cases stayed at zero. The temporary server was stopped after these checks. Fresh SQL bundle migration bodies/history were verified against all 14 source files; migration 14 was subsequently executed by the user in SQL Editor, with its database effects verified read-only.

The current catalog has 10 forms (4 Personal, 4 Business, 1 Conveyancing, 1 Appointment). New Client Questionnaire and Rideshare / Taxi GST pages/definitions have been deleted and their old URLs/API submissions are blocked. The user ran the existing-project SQL upgrade successfully. Read-only follow-up confirms 10 forms/versions, 8 content records, zero submissions/conveyancing cases and two private buckets; the removed definitions are absent. The script records migration 14 in the same transaction. All current private configuration is in `.env`, with `example.env` as the only template; older env filenames below are historical. LiveSign/email remain disabled and no verification request has been sent.


## Current verification scope — 2 December 2026

Cleanup validation passed: `pnpm test:answers`, TypeScript `--noEmit`, production `next build --webpack` (34 static generation steps), and `git diff --check`. Hosted read-only checks confirm 12 forms/versions, 8 content records, 0 submissions/customers/conveyancing cases, two nonpublic buckets and anonymous-access denial for submissions/profiles/draft columns. The configuration helper passed. Initial sandbox runs could not reach Google Fonts/Supabase; the network-enabled reruns passed. The build output and TypeScript cache were removed after validation. No hosted records, users, integrations or deployment settings were modified.

The laptop-only Docker databases, synthetic integration suites/accounts/records, old screenshots and local backup artifacts were removed at the user's request. Results and evidence paths in older sections below describe historical runs; those deleted artifacts are no longer available locally. The SQL migrations, hosted setup scripts, hosted readiness evidence and in-memory answer-rendering regression remain. Hosted Auth, owner/Vercel connection and live publishing acceptance are still pending. See [SETUP.md](SETUP.md) for the current workflow.


This is implementation evidence for the local core, not sign-off for every item in the earlier platform planning documents. Test accounts, authenticator enrollments, submissions, pages and document metadata are synthetic and confined to local Supabase.

## Latest local result

Production build (including TypeScript) passed. All **18 browser/database checks passed** with no uncaught browser runtime errors. The production dependency audit reported **0 vulnerabilities**. The configuration helper passed against the local project. The key-generation helper passed generation, existing-key protection, export-style existing-key protection and duplicate-entry rejection checks. `local-results.json` contains the sanitized integration result. A separate empty local database also applied all eight migrations successfully: 45 application tables had RLS enabled, no initial owner was created, new files defaulted to pending, and function/policy fingerprints matched the browser-tested database. See `fresh-migration-results.json`. Hosted acceptance remains pending.

## Executed checks

The repository's `tests/owner-workspace.cjs` exercises browser -> API -> PostgreSQL, not a mock provider. See ignored `.diagnostics/workspace-evidence/results.json` from the latest run for the definitive pass/fail result and screenshots.

Coverage includes anonymous/private/draft denial; no public signup or metadata role escalation; real login and MFA with AAL1 denial; branch-scoped staff and revocation; durable encrypted intake with concurrent retry deduplication; immutable original answers and reasoned corrections; stale-edit conflict handling; private drafts and publish permissions; escaped text content; managed form creation/publication/actual browser submission/version preservation; bounded request errors; document verification/private storage/audited downloads; staff landing with limited grants; original public routes/category counts/calculator behavior; every admin section; laptop/monitor/tablet/phone overflow and mobile navigation.

## Bugs found and corrected during local verification

- Disabling the email provider alongside global public signup prevented password login. The email provider stays enabled while global public signup stays disabled.
- A stale correction used a retryable SQLSTATE and could hang. Business conflicts now use explicit PostgREST HTTP 409 errors, with a prompt to refresh.
- The foundation migration defaulted file metadata to clean. New records now default to pending; downloads require explicit verification metadata and a clean status in the private verified bucket.
- A staff member granted only content editing could reach an overview they could not use. Entry now routes to the first permitted section; no permissions means denied access.
- Visual review found that detail queries requested protected draft columns, so the editor screens failed despite successful API tests. Detail queries now select their allowed projection and use the checked draft RPC; browser checks explicitly open both editors and exercise adding/removing questions.
- TypeScript caught the narrowed-session guard after the navigation change; it was corrected before the succeeding build.

## Explicit limits

No hosted project, real owner account, production email, scanner, live legacy import, actual calendar reservation or complex conditional form-builder parity has been verified. No load or penetration-test certification is implied. The basic managed form editor and operational reports are functional but do not yet implement the full planned platform. Backup restore, recovery, staged hosted access checks and client acceptance remain prerequisites for launch.

Current conveyancing integration: production build and TypeScript passed, all 18 updated workspace regressions and 12 submission/filter regressions passed. See CONVEYANCING.md and conveyancing-results.json for the separate 12 local integration checks. Provider/email responses are simulated; real credentials, hosted setup and account-specific approval/billing are unverified. Answer correction is now intentionally disabled.


## Approved public form menu — 19 November 2026

The production build and TypeScript passed after the twelve-form menu update. All six curated-form checks and all eighteen updated owner-workspace checks passed, with no uncaught browser errors. The configuration helper passed against local Supabase. The public menu contains 6 Personal, 4 Business (Company/Trust), 1 combined Conveyancing and 1 Appointment booking form. Retired pages and /apply aliases return 404; retired submission APIs reject requests; database publication guards prevent reactivation. Both appointment URLs work and synthetic appointment submissions persist through the owner regression suite. Footer links resolve, sitemap excludes retired forms, and 390/768/1536/2553-width directory screenshots have no overflow.

Before further synthetic regression fixtures were created, all 63 historical submission records matched their pre-migration count and SHA-256 digest. Original definitions and historical records are retained. See [PUBLIC-FORMS.md](PUBLIC-FORMS.md), [curated-forms-results.json](curated-forms-results.json) and the updated [local-results.json](local-results.json). Eleven migrations are now included; the older fresh-database eight-migration result above is historical evidence, not a fresh eleven-migration rehearsal. Hosted setup, live provider calls and email delivery remain unverified. No GitHub push was made.


## Permanent removal and test-data cleanup — 19 November 2026

The owner subsequently approved deleting the synthetic records and fully deleting unwanted forms. This supersedes the earlier archive/history-preservation decision. Removed 23 form source files, reduced the catalog to 12 definitions, deleted 13 unused database definitions, 20 QA form definitions, 6 QA pages, 66 verified synthetic submissions with their 66 linked clients, linked reviews/corrections/verification jobs, dummy drafts and test activity. Login accounts and access/office settings were preserved. Deletion was scoped to verified IDs after a broad local-table clear was rejected by automatic review; no broad truncation was performed.

Production build and TypeScript passed. Six updated curated-form browser/database checks, the read-only answer rendering check, syntax checks and configuration validation passed. Final local state: zero submissions, clients, appointment requests, conveyancing drafts and audit entries, with twelve forms and the existing login accounts retained. Hosted data, actual LiveSign and email were not touched; nothing was pushed to GitHub. Historical SQL migrations remain intact; the twelfth migration deletes removed definitions only if they have no remaining submissions.

## Client feedback and monthly website publishing — 30 November 2026

The final production build, including TypeScript, passed. Local browser checks confirmed both header phone links, Adelaide/Brisbane public office details, the updated team names and roles, all twelve approved forms, and removal of the closed office from new intake choices. Before the subsequent colour correction, both light colour previews were checked on the home, Information and news pages at 390, 768, 1280, 1536 and 2553 pixels, with no horizontal overflow or desktop navigation overlap. Mobile Information navigation also passed.

Using the existing local synthetic owner account and MFA, the publishing check created a private draft, published a taxation newsletter edition for November 2026, verified the public category/month archive, then saved private edits and republished it as a December conveyancing edition. Both published versions were retained during the check. Both permanent Information guides opened in the owner editor. No uncaught browser errors occurred, and submission, client and conveyancing-session counts remained unchanged. The temporary QA post, its revisions and its related audit entries were removed after verification.

The thirteenth migration was applied to local Supabase, the guide regions were seeded, and configuration validation passed. Hosted migration/deployment, real owner access and client approval of the guide/news copy remain separate setup steps. These checks sent no email or LiveSign requests, and no code was pushed to GitHub.

Header refinement: phone numbers now share the header's contact/action area without a separate strip or divider. The five main links have a rounded navigation group and selected-page styling; compact layouts use the mobile menu. In-app browser checks covered phone, tablet, laptop and wide-monitor layouts, with no horizontal overflow or overlap between the desktop navigation and header controls. Both telephone destinations, mobile Information navigation, menu closing and the selected Information state were checked. TypeScript and the whitespace check passed. Both original colour palettes remain unchanged.

## Inner-page design pass — 30 November 2026

Redesigned Our people, Information, News, Contact and the article/guide reading layouts. The new stylesheet loads through the inner-page hero component and every style is scoped to the inner-page surface. The homepage, header, footer and their existing styles matched the pre-task SHA-256 manifest. Existing form handlers and content publication/storage were not changed by this design pass.

The final production build, including TypeScript, passed. In-app browser checks covered the four main pages at desktop and 390-pixel phone widths; the Information guides and article reading layouts were also opened. No horizontal overflow was observed in those checks. A separate 320-pixel check found a clipped journal illustration; the final responsive fix passed both the card's own overflow check and the page check. The article title fitted at that size. The 900-pixel guide check confirmed a full-width heading and working contents targets. Both original palettes were checked, and the original blue/purple preference was restored. The final production preview reported no browser console errors.

Verified team search, combined role/search empty state and reset; stable accessible search naming after entering text; contact tabs with pointer and Home/End keyboard controls; appointment/form link destinations; Information disclosure answers; guide contents navigation; news category filtering and the monthly archive. Existing publication dates remain visible; no current news or staff portraits were invented. No client records were created and no email or LiveSign requests were sent. Hosted deployment was not performed and no code was pushed.

Visual references included [Haines Watts](https://www.hwca.com/) and [Bishop Fleming's Insights](https://www.bishopfleming.co.uk/insights), adapted to Raikan's existing paper-and-folder design. Screenshots and local evidence are kept in the ignored `.diagnostics/inner-pages/` directory. These checks are focused design/interaction verification, not a new full hosted acceptance or accessibility certification.

## Inner-page imagery — 30 November 2026

Added three self-hosted, AI-generated editorial images: a consultation, an accounting desk and a generic Australian home. They illustrate Our people, Contact, Information topic cards/guides, and News cards/reading pages. They do not depict actual Raikan staff, clients or premises. Asset paths, sizes, usage and the exact generation prompts are recorded in `docs/design/inner-pages/IMAGE-ASSETS.md`. WebP sources total 593,868 bytes; Next.js Image supplies responsive optimization.

TypeScript and the final production build passed. In-app browser checks confirmed the four main inner pages at 1280 pixels, all four plus both Information guides at 390 pixels, an article at 320 pixels, and Contact at 900 pixels. The new images loaded and no horizontal overflow was observed in these checks. Screenshots are in the ignored `.diagnostics/editorial-images/` directory. Development LCP hints prompted a loading-priority adjustment: primary introduction photos are preloaded, the first topic/card and article imagery loads eagerly, and subsequent News cards remain lazy. The final production preview confirmed those attributes, correct matching images for the existing conveyancer/property stories, and no browser console errors. Both colour choices retained unfiltered natural photo colours; the blue preference was restored.

The six-file homepage/shared-style protection manifest still matched after the imagery edits. No homepage, header, footer, palette, client data, form handler, database schema or publishing behaviour was changed by this pass. No client submissions, emails or LiveSign requests were made. The verified production build was left running locally; nothing was deployed or pushed to GitHub. These are focused UI/image checks, not a full performance benchmark or hosted release acceptance.

## Distinct page images and homepage trial — 30 November 2026

Following approval to try an image on the homepage, added an isolated `HomeImageStory` section below its existing service/enquiry area. Its image, copy and stylesheet are contained in their own component and scoped CSS. Removing the homepage import/render removes the trial. A newline-normalized comparison confirmed that the existing homepage markup is otherwise exact. The five protected shared header/footer/theme files still matched their earlier hashes; the homepage file is intentionally changed by this approved trial.

Separated the image families: Our people keeps the consultation, Information keeps its topic/guide covers, Contact now has its own telephone image, and News uses distinct document, house-key and small-business imagery. News thumbnails and their corresponding articles share their own cover. Both legacy and managed article rendering receive the same image-selection rule. New asset paths, generation prompts and rollback instructions are in `docs/design/inner-pages/IMAGE-ASSETS.md`.

The production build, including TypeScript, passed. Browser checks confirmed the new homepage section at 1280, 1920, 390 and 320 pixel widths, with loaded imagery and no horizontal overflow. Contact and News also passed 1280/390 pixel checks; Our people and the conveyancer article were opened at desktop width to confirm distinct matching images. The three homepage tabs selected the expected service and retained the correct category-specific form links. The new section's link opened Our people. Both original colour choices changed the section accents while leaving the photo unfiltered; blue was restored. The final production preview reported no browser console errors. Screenshots are stored in the ignored `.diagnostics/distinct-imagery/` directory. These checks do not establish a performance benchmark or full hosted release acceptance.

The verified production build is running locally. No client records or test posts were created, no forms were submitted, and no emails or LiveSign calls were made. No database, deployment or GitHub push was performed.

## Reversible People and Contact composition trial — 30 November 2026

Changed only `TeamDirectory.tsx` and `ContactChooser.tsx`, with new styling in `composition-trial.module.css`. People uses five equal-width desktop profiles and compact directory rows on smaller screens. Contact presents three visible cards rather than a tabbed panel. Existing CMS enquiry props and email/appointment/forms destinations are preserved. The homepage, shared styles, images, data and backend were not changed. SHA-256 checks verified all nine protected files and the two exact pre-trial rollback copies. See `docs/design/inner-pages/COMPOSITION-TRIAL.md` for the rollback procedure.

TypeScript, the production build and whitespace checks passed. In-app browser checks at 1280, 1920, 900, 390 and 320 pixels found no horizontal overflow on either trial layout. All five profile names/roles fitted; Contact action labels fitted at the tested widths. Team search, combined role/query empty state, reset, role-only filtering and restoring all five people passed after the page initialized. One early development navigation exceeded its browser deadline during cold compilation; reading the loaded DOM recovered the page. An initial automated search entry did not persist while that page was initializing; after reading the actual empty input state, the loaded controls passed the functional checks. The initial result is not treated as a passed check.

Verified all three Contact destinations and keyboard focus order from Email to Appointment to Forms without sending email or submitting a form. Both palettes were checked; blue was restored. No browser console errors were observed in the layout checks. Screenshots are stored in the ignored `.diagnostics/composition-trial/` folder. These are focused UI checks, not a full accessibility audit or hosted release acceptance. No client records, emails or LiveSign requests were created, and no code was pushed or deployed.

The final production preview was opened on both pages at 1280 pixels. Computed styles confirmed five equal profile columns and three Contact-card columns, with no horizontal overflow or console errors. The verified production preview was left running locally, and the People directory was selected for review. Final screenshots are `people-final.jpg` and `contact-final.jpg` in the trial evidence folder.

## Remaining public-page spacing — 1 December 2026

Refined the Information library and guides, News and article/page reading template, and the client forms directory. Existing guide imagery now shares the introduction row; short guide sections use balanced columns; News cards share consistent proportions; and directory headers and Company/Trust sections are more compact. Content sources, publication/storage, form fields and submission handling are unchanged. The homepage, header/footer, palettes and the People/Contact trial matched all twelve protected SHA-256 hashes. Exact rollback instructions are in `docs/design/inner-pages/SPACING-REFINEMENT.md`.

TypeScript and the isolated production build passed. Nine public routes passed 45 responsive layout cases across 320, 390, 900, 1280 and 1920 pixels without horizontal overflow or browser errors. Guide anchors, keyboard FAQ disclosure, News category links and forms search/empty/reset passed. Sixteen additional production checks covered four routes at 390/1920 pixels in both original palettes, verifying grid columns and title/image composition. The snapshot used for production matched all six current implementation files. The first isolated build attempt failed because Node propagated an unsupported `--env-file` option into the worker; the corrected runner loaded private values in memory and the build then completed.

Screenshots and measurements are in the ignored `.diagnostics/inner-spacing/` directory. The regular preview remains on localhost:3000. These checks are local UI evidence, not a hosted editing or release acceptance test. No forms were submitted, no emails or LiveSign requests were sent, and no code was pushed or deployed.

## Approved light homepage panels and client-review push checks — 2 December 2026

TypeScript and the final isolated production build passed. The build snapshot matched every changed source file. A sandboxed build attempt encountered a Windows directory-permission error; the isolated build completed after running outside that restriction. The candidate-file scan found no embedded secret patterns or private environment files, and `git diff --check` passed. All ten protected hashes for the homepage composition, shared header/footer, palettes and earlier spacing work still matched the pre-colour-change manifest.