# Remaining public-page spacing

1 December 2026. Extends the People/Contact composition work to the Information library, both information guides, News, shared published articles/pages and the client forms directory. The homepage, shared header/footer, both palettes and the earlier People/Contact trial are unchanged.

## Composition changes

- Guide images sit beside the introductory copy. The chapter index becomes a compact row, the short CMS sections use two columns on larger screens, and official resources sit alongside the next-step links. Phone layouts retain the original content order in one column.
- Information topic cards pair their existing photos and text instead of stacking oversized covers. Section introductions, the journal callout and FAQs use closer, consistent spacing.
- News uses equal-width stories and consistent image proportions. The reading-room note and library link are compact.
- Long articles place the existing image beside the title, with prose first and the help column on the right. Generic CMS pages share the same reading template, without an invented photograph.
- The forms directory uses a shorter introduction and adjacent Company/Trust groups on larger screens. A category containing one form uses the full row. Form fields, validation, API routes and submission handling are unchanged.

All new CSS is in `src/styles/inner-spacing.module.css` and requires a page-specific module class. The original shared stylesheets are untouched. Existing content still comes from the same CMS functions, and guide chapter IDs and public destinations remain intact.

## Verification

- TypeScript passed.
- The production build passed in an isolated snapshot outside the application checkout. Its six implementation files matched the current source byte-for-byte. The first build attempt failed because Node's `--env-file` argument was propagated into a Next.js worker's unsupported `NODE_OPTIONS`; loading the same private values in memory resolved that runner issue. No environment file was copied or changed.
- Browser layout checks covered nine routes at 320, 390, 900, 1280 and 1920 pixels: 45 cases, no horizontal overflow or out-of-viewport heading/control text, and no browser errors. Guide and article introductions use side-by-side imagery above 800 pixels and stack below it.
- Guide anchors, keyboard FAQ disclosure, News category navigation and directory search/empty/reset passed. The Conveyancing directory still contains one form.
- Production browser checks covered Information, Taxation, News and a conveyancing article at 390/1920 pixels in both palettes: 16 cases passed, including computed grid columns, image placement and no browser errors.
- SHA-256 checks confirmed all twelve protected homepage/shared-style/People/Contact files were unchanged. This is focused layout verification, not hosted CMS publication acceptance or a full accessibility audit. No client submissions, emails or LiveSign requests were sent.

Evidence and source backups are local and ignored by Git: `.diagnostics/inner-spacing/`. The normal development preview remains on port 3000; the temporary production comparison used port 3006. No push or deployment was performed.

## Exact local rollback

The source files already contained uncommitted work. To undo only this refinement, restore these five files from their exact copies at `.diagnostics/inner-spacing/before/`:

1. `src/app/(public)/information/page.tsx`
2. `src/app/(public)/information/[topic]/page.tsx`
3. `src/app/(public)/blog/page.tsx`
4. `src/components/public/ReadingArticle.tsx`
5. `src/components/public/FormsDirectory.tsx`

Then remove only the new `src/styles/inner-spacing.module.css`. Do not use Git reset/checkout, which would also remove earlier work. The manifest records the original file hashes and the protected-file hashes. This rollback is separate from the earlier People/Contact trial.
