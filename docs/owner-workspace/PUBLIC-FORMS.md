# Approved public forms

Updated 2 December 2026 after the client requested removing New Client Questionnaire and Rideshare / Taxi GST. There are **10 forms** before the owner publishes any additional custom forms. Appointment booking is retained.

| Service | Form | Public path |
| --- | --- | --- |
| Personal tax | New Individual Client Form | /new-individual-client-form |
| Personal tax | New Individual Tax File Number Application | /new-individual-tax-file-number-application |
| Personal tax | New Individual ABN Application | /new-individual-abn-application |
| Personal tax | Rental Property Summary | /rental-property-summary |
| Business accounting — Company | New Company Registration | /new-company-registration |
| Business accounting — Company | New Company Client Form | /new-company-client-form |
| Business accounting — Trust | New Trust Registration | /new-trust-registration |
| Business accounting — Trust | New Trust Client Form | /new-trust-client-form |
| Conveyancing | New Client Conveyancing Form | /nc |
| Appointments | Appointment Booking Form | /appointment-booking-form |

The /appointment alias still opens Appointment booking. The three homepage service links filter to 4 Personal, 4 Business and 1 Conveyancing form. Appointment booking is also available from the full directory and site navigation.

All other form components, page routes, validation contracts and catalog definitions have been deleted, including the old purchaser/vendor forms. Contact remains an office-information page. Newsletter signup and the enquiry components are removed. A small URL tombstone list prevents removed form URLs from being reused accidentally; it contains no questions or rendering code. Historical SQL migrations remain in sequence for reproducible database setup.

The earlier local synthetic data and Docker testing environment have been removed. Login/access settings and hosted website content are preserved. The two newly retired forms have no rendering code or catalog field definitions; their old URLs and submission endpoints reject access, and published database fallbacks cannot reintroduce them into the directory or sitemap.

For the existing hosted project, run `supabase/setup/remove-two-personal-forms.sql` once in SQL Editor. It applies and records migration `20261202000000_remove_two_personal_forms.sql`, deletes the two definitions only if they have no submissions, and prevents republishing retired slugs. It deliberately refuses to delete submitted answers. The user applied this upgrade to the hosted project on 2 December 2026; read-only verification confirmed that the retired definitions are absent and the remaining 10 forms and versions are intact. Do not rerun it on that project. Fresh deployments should apply all fourteen migrations, or the fresh-only bundle, before seeding.

The retained `pnpm test:answers` check runs in memory. Directory, sitemap and removed-route checks should use the intended deployment without sending a real client form or LiveSign request.
