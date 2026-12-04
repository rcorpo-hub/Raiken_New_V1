-- Shared quote/main-site tracking. Existing enquiries and queued messages are
-- retained. Only enquiries created with tracking enabled enter the new funnel.
begin;
alter table public.quote_leads
 add column tracking_enabled boolean not null default false,
 add column tracking_token_hash text unique check(tracking_token_hash ~ '^[a-f0-9]{64}$'),
 add column stage text not null default 'new' check(stage in ('new','contacted','in_progress','converted','not_converted')),
 add column intake_started_at timestamptz,
 add column converted_at timestamptz,
 add column conversion_method text check(conversion_method in ('intake','manual')),
 add column converted_submission_id uuid references public.submissions(id),
 add column assigned_to uuid references public.profiles(id),
 add column next_followup_at timestamptz,
 add column followup_paused boolean not null default false,
 add column revision integer not null default 1,
 add constraint quote_conversion_consistent check(
   (stage='converted' and converted_at is not null and conversion_method is not null)
   or (stage<>'converted' and converted_at is null and conversion_method is null and converted_submission_id is null));
create index quote_leads_funnel on public.quote_leads(created_at desc) where tracking_enabled and kind='quote';
create index quote_leads_followup on public.quote_leads(next_followup_at) where tracking_enabled and not followup_paused and stage not in ('converted','not_converted');
create table public.quote_intake_links (
 session_id uuid primary key references public.conveyancing_sessions(id),
 lead_id uuid not null references public.quote_leads(id),
 created_at timestamptz not null default now()
);
create index quote_intake_links_lead on public.quote_intake_links(lead_id);
create table public.quote_lead_activity (
 id uuid primary key default gen_random_uuid(),
 lead_id uuid not null references public.quote_leads(id),
 actor_id uuid references public.profiles(id),
 actor_name text not null default '',
 kind text not null check(kind in ('intake_started','intake_received','followup_updated')),
 stage_from text, stage_to text, note text not null default '' check(length(note)<=2000),
 created_at timestamptz not null default now()
);
create index quote_lead_activity_history on public.quote_lead_activity(lead_id,created_at desc);
alter table public.quote_intake_links enable row level security;
alter table public.quote_lead_activity enable row level security;
revoke all on public.quote_intake_links,public.quote_lead_activity from public,anon,authenticated;
grant all on public.quote_intake_links,public.quote_lead_activity to service_role;
insert into public.permissions(code,description) values
 ('leads.read','Read quote enquiries and conversion reports'),
 ('leads.manage','Update quote follow-up and manual conversion') on conflict do nothing;
insert into public.role_permissions(role_id,permission_code) values ('owner','leads.read'),('owner','leads.manage') on conflict do nothing;
-- Do not grant staff access to delivery payloads or capability-token hashes.
grant select(id,reference,kind,service,choice,contact,callback,callback_time,attribution,fee_snapshot,created_at,
 tracking_enabled,stage,intake_started_at,converted_at,conversion_method,converted_submission_id,
 assigned_to,next_followup_at,followup_paused,revision) on public.quote_leads to authenticated;
create policy quote_staff_read on public.quote_leads for select to authenticated using(public.admin_can('leads.read'));
grant select on public.quote_lead_activity to authenticated;
create policy quote_activity_staff_read on public.quote_lead_activity for select to authenticated using(public.admin_can('leads.read'));

create or replace function public.create_quote_enquiry(p_lead jsonb,p_jobs jsonb,p_actor text,p_hour_limit integer,p_phone_limit integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare existing public.quote_leads; saved public.quote_leads; j jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_lead->>'idempotency_key',0));
 select * into existing from public.quote_leads where idempotency_key=(p_lead->>'idempotency_key')::uuid;
 if found then
   if existing.request_hash<>p_lead->>'request_hash' then raise exception 'QUOTE_IDEMPOTENCY_CONFLICT'; end if;
   return jsonb_build_object('id',existing.id,'reference',existing.reference,'created',false,'tracking',existing.tracking_enabled and existing.tracking_token_hash is not distinct from (p_lead->>'tracking_token_hash'));
 end if;
 perform public.quote_take_limit('ip:'||p_actor,p_hour_limit,3600);
 perform public.quote_take_limit('phone:'||(p_lead->>'phone_hash'),p_phone_limit,86400);
 insert into public.quote_leads(reference,idempotency_key,request_hash,access_token_hash,unsubscribe_hash,phone_hash,kind,service,choice,contact,callback,callback_time,attribution,consent,fee_snapshot,tracking_enabled,tracking_token_hash)
 values(p_lead->>'reference',(p_lead->>'idempotency_key')::uuid,p_lead->>'request_hash',p_lead->>'access_token_hash',p_lead->>'unsubscribe_hash',p_lead->>'phone_hash',p_lead->>'kind',p_lead->>'service',p_lead->>'choice',p_lead->'contact',(p_lead->>'callback')::boolean,coalesce(p_lead->>'time',''),p_lead->'attribution',p_lead->'consent',p_lead->'fee_snapshot',coalesce((p_lead->>'tracking_enabled')::boolean,false),p_lead->>'tracking_token_hash') returning * into saved;
 for j in select value from jsonb_array_elements(p_jobs) loop
   insert into public.quote_outbox(lead_id,channel,payload,status,depends_on)
   values(saved.id,j->>'channel',j->'payload',case when j->>'channel'='client_sms' and exists(select 1 from public.quote_sms_suppressions where phone_hash=saved.phone_hash) then 'suppressed' else j->>'status' end,j->>'depends_on');
 end loop;
 return jsonb_build_object('id',saved.id,'reference',saved.reference,'created',true,'tracking',saved.tracking_enabled);
end $$;

-- Attribution is deliberately separate from draft ownership. A link cannot read
-- answers, mutate the lead, or recover another person's saved form.
create function public.bind_quote_intake(p_session uuid,p_session_hash text,p_tracking_hash text) returns boolean
language plpgsql security definer set search_path='' as $$
declare draft public.conveyancing_sessions; lead public.quote_leads; linked uuid;
begin
 select * into draft from public.conveyancing_sessions where id=p_session and token_hash=p_session_hash and expires_at>now() for update;
 if not found or draft.submitted_submission_id is not null then return false; end if;
 select * into lead from public.quote_leads where tracking_token_hash=p_tracking_hash and tracking_enabled and kind='quote'
 and service in ('buy','sell','buy-sell') for update;
 if not found then return false; end if;
 select lead_id into linked from public.quote_intake_links where session_id=p_session;
 if found then
  if linked<>lead.id then raise exception 'Another enquiry owns this draft attribution' using errcode='23505'; end if;
  return true;
 end if;
 insert into public.quote_intake_links(session_id,lead_id) values(p_session,lead.id);
 update public.quote_leads set intake_started_at=coalesce(intake_started_at,now()),revision=revision+1 where id=lead.id;
 insert into public.quote_lead_activity(lead_id,kind) values(lead.id,'intake_started');
 return true;
end $$;

-- A trigger participates in the exact same transaction as the accepted intake.
-- Retrying submission, additional parties and later matters do not double count.
create function private.convert_quote_on_intake() returns trigger
language plpgsql security definer set search_path='' as $$
declare target uuid; previous text;
begin
 select l.lead_id into target from public.quote_intake_links l where l.session_id=new.session_id;
 if target is null then return new; end if;
 select stage into previous from public.quote_leads where id=target for update;
 if previous='converted' then return new; end if;
 update public.quote_leads set stage='converted',converted_at=now(),conversion_method='intake',converted_submission_id=new.submission_id,
 followup_paused=true,next_followup_at=null,revision=revision+1 where id=target;
 insert into public.quote_lead_activity(lead_id,kind,stage_from,stage_to) values(target,'intake_received',previous,'converted');
 return new;
end $$;
create trigger convert_quote_after_intake after insert on public.conveyancing_cases for each row execute function private.convert_quote_on_intake();

create function public.admin_update_quote_lead(p_id uuid,p_revision integer,p_stage text,p_note text,p_assigned uuid,p_due timestamptz,p_paused boolean) returns integer
language plpgsql security definer set search_path='' as $$
declare lead public.quote_leads; next_revision integer;
begin
 if not public.admin_can('leads.manage') or not public.admin_can('leads.read') then raise exception 'Not authorised' using errcode='42501'; end if;
 if p_stage not in ('new','contacted','in_progress','converted','not_converted') or p_stage is null or p_note is null or length(p_note)>2000 or p_paused is null then raise exception 'Invalid follow-up'; end if;
 select * into lead from public.quote_leads where id=p_id and tracking_enabled and kind='quote' for update;
 if not found then raise exception 'Enquiry unavailable' using errcode='42501'; end if;
 if lead.revision<>p_revision then raise exception 'Enquiry changed' using errcode='40001'; end if;
 if lead.conversion_method='intake' and p_stage<>'converted' then raise exception 'A received intake remains converted'; end if;
 if p_stage='converted' and lead.stage<>'converted' and lead.service in ('buy','sell','buy-sell') then raise exception 'Buying and selling convert when their intake is received'; end if;
 if p_stage is distinct from lead.stage and length(trim(p_note))<3 then raise exception 'Add a note for the stage change'; end if;
 if p_assigned is not null and not exists(select 1 from public.profiles p where p.id=p_assigned and p.status='active'
 and (exists(select 1 from public.user_roles ur join public.role_permissions rp on rp.role_id=ur.role_id where ur.user_id=p.id and rp.permission_code='leads.manage')
 or exists(select 1 from public.user_permissions up where up.user_id=p.id and up.permission_code='leads.manage'))) then raise exception 'Choose an active follow-up team member'; end if;
 update public.quote_leads set stage=p_stage,assigned_to=p_assigned,
 next_followup_at=case when p_stage in ('converted','not_converted') then null else p_due end,
 followup_paused=case when p_stage in ('converted','not_converted') then true else p_paused end,
 converted_at=case when p_stage='converted' then coalesce(converted_at,now()) else null end,
 conversion_method=case when p_stage='converted' then coalesce(conversion_method,'manual') else null end,
 converted_submission_id=case when p_stage='converted' then converted_submission_id else null end,
 revision=revision+1 where id=p_id returning revision into next_revision;
 insert into public.quote_lead_activity(lead_id,actor_id,actor_name,kind,stage_from,stage_to,note) values(p_id,auth.uid(),coalesce((select display_name from public.profiles where id=auth.uid()),'Team member'),'followup_updated',lead.stage,p_stage,p_note);
 insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'quote.followup_updated','quote_lead',p_id);
 return next_revision;
end $$;
create function public.admin_quote_summary() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('generated',count(*),'started',count(*) filter(where intake_started_at is not null),
 'converted',count(*) filter(where stage='converted'),'manual',count(*) filter(where stage='converted' and conversion_method='manual'),
 'due',count(*) filter(where next_followup_at<=now() and not followup_paused and stage not in ('converted','not_converted')))
 from public.quote_leads where kind='quote' and tracking_enabled;
$$;
create function public.admin_quote_assignees() returns table(id uuid,display_name text)
language sql stable security definer set search_path='' as $$
 select p.id,p.display_name from public.profiles p where p.status='active'
 and public.admin_can('leads.read') and public.admin_can('leads.manage')
 and (exists(select 1 from public.user_roles ur join public.role_permissions rp on rp.role_id=ur.role_id where ur.user_id=p.id and rp.permission_code='leads.manage')
 or exists(select 1 from public.user_permissions up where up.user_id=p.id and up.permission_code='leads.manage')) order by p.display_name,p.id;
$$;
revoke all on function public.bind_quote_intake(uuid,text,text),public.admin_update_quote_lead(uuid,integer,text,text,uuid,timestamptz,boolean),public.admin_quote_summary() from public,anon,authenticated;
grant execute on function public.bind_quote_intake(uuid,text,text) to service_role;
grant execute on function public.admin_update_quote_lead(uuid,integer,text,text,uuid,timestamptz,boolean),public.admin_quote_summary() to authenticated;
revoke all on function public.admin_quote_assignees() from public,anon,authenticated;
grant execute on function public.admin_quote_assignees() to authenticated;
revoke all on function private.convert_quote_on_intake() from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
