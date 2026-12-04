-- Statuses are staff-recorded; no scheduled verification polling or callbacks.
alter table public.conveyancing_cases
 add column status_revision integer not null default 0,
 add column manual_status_updated_at timestamptz,
 add column manual_status_updated_by uuid references auth.users(id),
 add column manual_status_note text;

update public.conveyancing_jobs set state='done',lease_until=null,updated_at=now()
 where kind='sync' or (kind='email' and coalesce(payload->>'kind','') not like 'firm_%');

create function public.admin_record_conveyancing_status(p_id uuid,p_revision integer,p_people jsonb,p_aml text,p_risk text,p_note text) returns integer
language plpgsql security definer set search_path='' as $$
declare matter public.conveyancing_cases; branch uuid; total integer; overall text; before_people jsonb;
begin
 select s.branch_id into branch from public.submissions s where s.id=p_id;
 if not found or not public.admin_can('submissions.read',branch) or not public.admin_can('submissions.review',branch)
 then raise exception 'Not authorised' using errcode='42501'; end if;
 select * into matter from public.conveyancing_cases where submission_id=p_id for update;
 if not found then raise exception 'Matter unavailable' using errcode='42501'; end if;
 if p_revision is null or matter.status_revision<>p_revision then raise exception 'Status changed' using errcode='40001'; end if;
 if p_people is null or jsonb_typeof(p_people)<>'array' or p_aml is null or p_aml not in ('','pending','in_progress','needs_review','proceeding','not_proceeding')
 or p_risk is null or p_risk not in ('','Low','Medium','High') or p_note is null or length(trim(p_note))<1 or length(p_note)>2000
 then raise exception 'Check the status and add a note'; end if;
 select count(*),jsonb_agg(jsonb_build_object('partyId',party_id,'status',status) order by party_index) into total,before_people
 from public.conveyancing_people where submission_id=p_id;
 if total<1 or jsonb_array_length(p_people)<>total
 or (select count(distinct item->>'partyId') from jsonb_array_elements(p_people) item)<>total
 or exists(select 1 from jsonb_array_elements(p_people) item where jsonb_typeof(item)<>'object'
   or item->>'status' is null or item->>'status' not in ('unverified','verified','failed','needs_review')
   or not exists(select 1 from public.conveyancing_people p where p.submission_id=p_id and p.party_id=item->>'partyId'))
 then raise exception 'Check every person on this matter'; end if;
 update public.conveyancing_people p set status=item->>'status',updated_at=now()
 from jsonb_array_elements(p_people) item where p.submission_id=p_id and p.party_id=item->>'partyId';
 select case when bool_or(status='failed') then 'failed' when bool_or(status='needs_review') then 'needs_review'
 when bool_and(status='verified') then 'verified' else 'unverified' end into overall
 from public.conveyancing_people where submission_id=p_id;
 update public.conveyancing_cases set verification_status=overall,aml_status=nullif(p_aml,''),aml_risk_rating=nullif(p_risk,''),
 manual_status_note=trim(p_note),manual_status_updated_by=auth.uid(),manual_status_updated_at=now(),status_revision=status_revision+1,updated_at=now()
 where submission_id=p_id;
 insert into public.conveyancing_events(submission_id,event_key,kind,safe_metadata)
 values(p_id,'manual-status:'||p_id||':'||(p_revision+1),'manual_status_updated',jsonb_build_object(
 'actor_id',auth.uid(),'note',trim(p_note),'people_before',before_people,'people_after',p_people,
 'aml_before',matter.aml_status,'aml_after',nullif(p_aml,''),'risk_before',matter.aml_risk_rating,'risk_after',nullif(p_risk,'')));
 insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),'conveyancing.status_recorded','submission',p_id);
 return p_revision+1;
end $$;
revoke all on function public.admin_record_conveyancing_status(uuid,integer,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.admin_record_conveyancing_status(uuid,integer,jsonb,text,text,text) to authenticated;
