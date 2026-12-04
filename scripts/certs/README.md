# Supabase PostgreSQL certificate authority

`supabase-prod-ca-2021.crt` is a **public CA certificate**, not a private key or
project credential. Downloaded from the HTTPS URL configured by Supabase Studio:
https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt

Provider source for that URL:
https://github.com/supabase/supabase/blob/master/apps/studio/hooks/custom-content/custom-content.json

The shared migration client explicitly trusts this CA while retaining
`rejectUnauthorized: true` and normal hostname validation. It does not change the
computer's trust store. Do not disable verification to resolve a connection error.

Provider guidance: https://supabase.com/docs/guides/platform/ssl-enforcement
