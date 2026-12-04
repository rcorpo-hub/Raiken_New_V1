-- A test submission must never release office/customer notification emails later.
alter table public.conveyancing_cases add column suppress_notifications boolean not null default false;

create function public.accept_conveyancing_test_submission(p_session uuid,p_token_hash text,p_hash text,p_reference text,p_summary jsonb,p_cipher bytea,p_meta jsonb,p_people jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare accepted jsonb; target uuid;
begin
 accepted:=public.accept_conveyancing_submission(p_session,p_token_hash,p_hash,p_reference,p_summary,p_cipher,p_meta,p_people);
 target:=(accepted->>'id')::uuid;
 update public.conveyancing_cases set suppress_notifications=true where submission_id=target;
 insert into public.conveyancing_events(submission_id,event_key,kind)
 values(target,'notifications-suppressed:'||target,'test_notifications_suppressed') on conflict(event_key) do nothing;
 return accepted;
end $$;

-- Intake-triggered work is scoped to the submitted matter, not the older backlog.
create function public.claim_conveyancing_submission_jobs(p_submission uuid,p_limit integer default 1) returns setof public.conveyancing_jobs
language sql security definer set search_path='' as $$
 update public.conveyancing_jobs j set state='processing',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',updated_at=now()
 where j.id in (select id from public.conveyancing_jobs where submission_id=p_submission
 and ((state='pending' and run_after<=now()) or (state='processing' and lease_until<now()))
 order by run_after for update skip locked limit least(greatest(p_limit,1),3))
 returning j.*;
$$;
revoke all on function public.accept_conveyancing_test_submission(uuid,text,text,text,jsonb,bytea,jsonb,jsonb),public.claim_conveyancing_submission_jobs(uuid,integer) from public,anon,authenticated;
grant execute on function public.accept_conveyancing_test_submission(uuid,text,text,text,jsonb,bytea,jsonb,jsonb),public.claim_conveyancing_submission_jobs(uuid,integer) to service_role;
