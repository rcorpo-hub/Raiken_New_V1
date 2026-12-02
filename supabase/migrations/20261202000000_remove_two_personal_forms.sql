-- Client-approved retirement of two Personal tax forms. Never erase submitted answers.
begin;
set local lock_timeout = '10s';
lock table public.forms in share row exclusive mode;
lock table public.form_versions in share row exclusive mode;
do $$ begin
 if exists(select 1 from public.submissions s join public.forms f on f.id=s.form_id
  where f.slug in ('new-client-questionnaire-form','rideshare-taxi-gst')) then
  raise exception 'These forms have submissions. Review record retention before deleting their definitions.';
 end if;
end $$;
alter table public.form_versions disable trigger immutable_published_form;
delete from public.forms where slug in ('new-client-questionnaire-form','rideshare-taxi-gst');
alter table public.form_versions enable trigger immutable_published_form;

create or replace function public.protect_retired_public_forms() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.status='published' and new.slug in (
  'i-am-purchaser',
  'i-am-vendor',
  'residential-property',
  'form-for-vendor-sales',
  'buyer-form',
  'quote-calculator',
  'tax-declaration-form',
  'shiva-family-trust',
  'shree-ashapuri-unit-trust',
  'paarthav-family-trust',
  'digital-signature',
  'contact-us',
  'support',
  'new-client-questionnaire-form',
  'rideshare-taxi-gst'
 ) then raise exception 'This form is retired; earlier submissions remain available' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function public.protect_retired_public_forms() from public,anon,authenticated;
grant execute on function public.protect_retired_public_forms() to service_role;
notify pgrst, 'reload schema';
commit;
