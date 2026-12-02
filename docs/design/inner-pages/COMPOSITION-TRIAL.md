# People and Contact composition trial

30 November 2026. This is a reversible design trial requested after reviewing excess empty space. It changes the arrangement of existing content on Our people and Contact. It does not change the homepage, images, palettes, header/footer, CMS data, forms or backend.

## Changes

- People: heading, introduction and search form a single directory header. Five profiles occupy one equal-width desktop row. Narrower layouts use compact directory rows. Repeated card numbers and the repeated company-name footer are omitted. Search, role filters, result counts and the empty/reset state remain.
- Contact: replaces the large tabbed two-column panel with three simultaneously visible cards for email, appointments and client forms. Existing destinations are preserved. The primary enquiry title, description and email still come from the same CMS props. The component no longer needs browser state or client JavaScript.
- All new styling is contained in `src/styles/composition-trial.module.css`. Existing shared styles are untouched.

## Exact rollback

The pre-trial files were already uncommitted, so do not use a Git reset or checkout to revert this experiment. Restore these two files from their exact byte-for-byte copies under `.diagnostics/composition-trial/before/`:

1. `src/components/public/TeamDirectory.tsx`
2. `src/components/public/ContactChooser.tsx`

Then remove only the newly introduced `src/styles/composition-trial.module.css`. The original stylesheet has not been edited, so restoring the components brings back their former layout and Contact tabs. `.diagnostics/composition-trial/manifest.json` records the two original file hashes and the nine protected homepage/shared-file hashes. These local backups are ignored by Git and remain on this PC.

Screenshots and layout-check evidence are stored in `.diagnostics/composition-trial/`. This trial has not been committed, pushed or deployed.

## Verification

TypeScript and the production build passed. Both layouts were checked at 320, 390, 900, 1280 and 1920 pixel widths without horizontal overflow or clipped profile/action text. Team search, role filters, combined-filter empty/reset behaviour, Contact link destinations, keyboard action order and both palettes were checked. The final production preview retained five equal desktop profile columns and three Contact-card columns, with no browser console errors. It is running locally for comparison at `/team#meet-the-team` and `/contact-us#contact-options`.
