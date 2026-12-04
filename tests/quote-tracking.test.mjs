import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {uuid_ossp} from '@electric-sql/pglite/contrib/uuid_ossp';

// In-memory PostgreSQL only. No environment files, network or provider modules.
test('shared schema, lead permissions and conversion transactions',async t=>{
 const db=new PGlite({extensions:{btree_gist,pgcrypto,uuid_ossp}});t.after(()=>db.close());
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to anon,authenticated,service_role;
 create schema supabase_migrations; create table supabase_migrations.schema_migrations(version text primary key,statements text[],name text);
 `);
 // Rehearse adding the main app to an already configured quote project.
 const installed=['202611200001_quote_delivery.sql','202611200002_independent_delivery.sql'];
 for(const name of installed)await db.exec(await readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8'));
 await db.exec("create table public.unrelated_app_test(id integer primary key); insert into public.unrelated_app_test values(1); alter table public.unrelated_app_test enable row level security; grant select on public.unrelated_app_test to anon; create policy existing_app_read on public.unrelated_app_test for select to anon using(true);");
 for(const name of (await readdir(new URL('../supabase/migrations/',import.meta.url))).filter(name=>name.endsWith('.sql')&&!installed.includes(name)).sort()){
  try{await db.exec(await readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8'));}
  catch(error){throw new Error(`Migration ${name}: ${error.message}`);}
 }
 const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
 await t.test('main-site install preserves unrelated application policies and grants',async()=>{
  await db.exec('set role anon');assert.equal((await db.query('select * from public.unrelated_app_test')).rows.length,1);await db.exec('reset role');
 });
 const hash=value=>createHash('sha256').update(value).digest('hex');
 async function createLead(service='buy',extra={}){
  const token=randomUUID(),key=randomUUID();
  const lead={reference:'TEST-'+randomUUID(),idempotency_key:key,request_hash:'request',access_token_hash:hash('access'+key),unsubscribe_hash:hash('unsub'+key),phone_hash:'phone',kind:'quote',service,choice:service==='transfer'?'family':'below',contact:{name:'Synthetic Customer',email:'fixture@example.invalid',phone:'+61412345678'},callback:false,attribution:{utm_source:'google'},consent:{},fee_snapshot:{},tracking_enabled:true,tracking_token_hash:hash(token),...extra};
  const create=()=>one('select public.create_quote_enquiry($1,$2,$3,100,100) as result',[JSON.stringify(lead),'[]',key]);
  const saved=(await create()).result;
  return {id:saved.id,token,lead,create};
 }
 const {current_version_id:version}=await one("select current_version_id from public.forms where slug='conveyancing-intake'");
 async function draft(){const id=randomUUID();await db.query('insert into public.conveyancing_sessions(id,token_hash,form_version_id) values($1,$2,$3)',[id,'owned-draft',version]);return id;}
 const bind=(session,token,sessionHash='owned-draft')=>one('select public.bind_quote_intake($1,$2,$3) as bound',[session,sessionHash,hash(token)]);
 const accept=session=>one("select public.accept_conveyancing_submission($1,'owned-draft','same-payload',$2,$3,decode('01','hex'),'{}',$4) as result",[session,'FORM-'+randomUUID(),JSON.stringify({applicant_name:'Synthetic',applicant_email:'fixture@example.invalid'}),JSON.stringify([{id:'person1'}])]);
 await t.test('new enquiries remain separate while retries return the original lead',async()=>{
  const lead=await createLead();assert.equal((await lead.create()).result.id,lead.id);
  const second=await createLead();assert.notEqual(second.id,lead.id);
 });
 await t.test('invalid tracking and wrong draft credentials cannot bind; attribution is immutable',async()=>{
  const a=await createLead(),b=await createLead(),session=await draft();
  assert.equal((await bind(session,a.token,'wrong')).bound,false);
  assert.equal((await bind(session,'unknown')).bound,false);
  assert.equal((await bind(session,a.token)).bound,true);
  await assert.rejects(bind(session,b.token),/Another enquiry/);
  assert.equal((await bind(await draft(),b.token)).bound,true);
  assert.equal((await one('select stage from public.quote_leads where id=$1',[a.id])).stage,'new');
 });
 await t.test('first received intake converts once, independent of mail and LiveSign',async()=>{
  const lead=await createLead('buy-sell'),session=await draft();await bind(session,lead.token);
  const first=(await accept(session)).result;
  const again=(await accept(session)).result;assert.equal(first.id,again.id);
  const row=await one('select stage,conversion_method,converted_submission_id from public.quote_leads where id=$1',[lead.id]);
  assert.deepEqual(row,{stage:'converted',conversion_method:'intake',converted_submission_id:first.id});
  const next=await draft();await bind(next,lead.token);await accept(next);
  assert.equal((await one("select count(*)::int n from public.quote_lead_activity where lead_id=$1 and kind='intake_received'",[lead.id])).n,1);
 });
 await t.test('failed intake transactions do not convert a lead',async()=>{
  const lead=await createLead(),session=await draft();await bind(session,lead.token);
  await assert.rejects(db.query("select public.accept_conveyancing_submission($1,'owned-draft','hash','BAD','{}',decode('01','hex'),'{}','[]')",[session]));
  assert.equal((await one('select stage from public.quote_leads where id=$1',[lead.id])).stage,'new');
 });

 await t.test('personal tests permanently suppress notifications and claim only their own jobs',async()=>{
  const session=await draft();
  const args=[session,'TEST-ISOLATED-'+randomUUID(),JSON.stringify({applicant_name:'Synthetic Test Person',applicant_email:'personal@example.invalid'}),JSON.stringify([{id:'person1'}])];
  const sql="select public.accept_conveyancing_test_submission($1,'owned-draft','same-payload',$2,$3,decode('01','hex'),'{}',$4) as result";
  const saved=(await one(sql,args)).result;
  assert.equal((await one('select suppress_notifications from public.conveyancing_cases where submission_id=$1',[saved.id])).suppress_notifications,true);
  assert.equal((await one(sql,args)).result.id,saved.id);
  const claimed=(await db.query('select * from public.claim_conveyancing_submission_jobs($1,3)',[saved.id])).rows;
  assert.equal(claimed.length,1);assert(claimed.every(job=>job.submission_id===saved.id));
  assert.equal((await one("select count(*)::int count from public.conveyancing_events where submission_id=$1 and kind='test_notifications_suppressed'",[saved.id])).count,1);
  // The normal acceptance retry cannot clear a test's suppression marker.
  await db.query("select public.accept_conveyancing_submission($1,'owned-draft','same-payload',$2,$3,decode('01','hex'),'{}',$4)",args);
  assert.equal((await one('select suppress_notifications from public.conveyancing_cases where submission_id=$1',[saved.id])).suppress_notifications,true);
  await db.exec('set role anon');
  await assert.rejects(db.query('select * from public.claim_conveyancing_submission_jobs($1,1)',[saved.id]),/permission denied/);
  await db.exec('reset role');
 });
 const owner=randomUUID(),editor=randomUUID();
 await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'owner@example.invalid',now()),($2,'editor@example.invalid',now())",[owner,editor]);
 await db.query('select public.bootstrap_workspace_owner($1)',[owner]);
 await db.query("insert into public.user_roles(user_id,role_id) values($1,'content_editor')",[editor]);
 async function asUser(id,aal='aal2'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[id,JSON.stringify({sub:id,aal})]);await db.exec('set role authenticated');}

 await t.test('staff record per-person statuses atomically with permissions, MFA, revision and history',async()=>{
  const session=await draft();
  const saved=await accept(session);const id=saved.result.id;
  const people=JSON.stringify([{partyId:'person1',status:'verified'}]);
  await asUser(editor);
  await assert.rejects(db.query("select public.admin_record_conveyancing_status($1,0,$2,'proceeding','Low','Checked portal')",[id,people]),/Not authorised/);
  await db.exec('reset role');
  const reviewer=randomUUID();
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'reviewer@example.invalid',now())",[reviewer]);
  await db.query("insert into public.user_permissions(user_id,permission_code) values($1,'submissions.read'),($1,'submissions.review')",[reviewer]);
  await db.query("insert into public.user_branch_access(user_id,branch_id) select $1,id from public.branches where code='brisbane'",[reviewer]);
  await asUser(reviewer);
  await assert.rejects(db.query("select public.admin_record_conveyancing_status($1,0,$2,'proceeding','Low','Wrong branch')",[id,people]),/Not authorised/);
  await asUser(owner,'aal1');
  await assert.rejects(db.query("select public.admin_record_conveyancing_status($1,0,$2,'proceeding','Low','Checked portal')",[id,people]),/Not authorised/);
  await asUser(owner);
  await assert.rejects(db.query("select public.admin_record_conveyancing_status($1,0,$2,'proceeding','Low','')",[id,people]),/add a note/);
  await assert.rejects(db.query("select public.admin_record_conveyancing_status($1,0,$2,'proceeding','Low','Checked')",[id,JSON.stringify([{partyId:'other-person',status:'verified'}])]),/every person/);
  await db.query("select public.admin_record_conveyancing_status($1,0,$2,'proceeding','Low','Checked portal')",[id,people]);
  const state=await one('select verification_status,status_revision,manual_status_updated_by,last_synced_at,send_status from public.conveyancing_cases where submission_id=$1',[id]);
  assert.equal(state.verification_status,'verified');assert.equal(state.status_revision,1);assert.equal(state.manual_status_updated_by,owner);assert.equal(state.last_synced_at,null);assert.equal(state.send_status,'pending_send');
  assert.equal((await one("select count(*)::int count from public.conveyancing_events where submission_id=$1 and kind='manual_status_updated'",[id])).count,1);
  await assert.rejects(db.query("select public.admin_record_conveyancing_status($1,0,$2,'proceeding','Low','Stale')",[id,people]),/Status changed/);
  await db.exec('reset role');
  const second=await accept(await draft());
  await db.query("insert into public.conveyancing_people(submission_id,party_id,party_index) values($1,'person2',1)",[second.result.id]);
  await asUser(owner);
  const mixed=JSON.stringify([{partyId:'person1',status:'verified'},{partyId:'person2',status:'unverified'}]);
  await db.query("select public.admin_record_conveyancing_status($1,0,$2,'pending','','One person pending')",[second.result.id,mixed]);
  assert.equal((await one('select verification_status from public.conveyancing_cases where submission_id=$1',[second.result.id])).verification_status,'unverified');
  await assert.rejects(db.query("select public.admin_record_conveyancing_status($1,1,$2,'pending','','Missing person')",[second.result.id,people]),/every person/);
  await assert.rejects(db.query("select public.admin_record_conveyancing_status($1,1,$2,'pending','','Duplicate person')",[second.result.id,JSON.stringify([{partyId:'person1',status:'verified'},{partyId:'person1',status:'verified'}])]),/every person/);
  await db.exec('reset role');
 });
 const transfer=await createLead('transfer');
 await t.test('family transfer is staff-managed and cannot bind to a purchaser/vendor draft',async()=>{
  assert.equal((await bind(await draft(),transfer.token)).bound,false);
  await asUser(owner);
  await db.query("select public.admin_update_quote_lead($1,1,'converted','Client confirmed',null,null,false)",[transfer.id]);
  const row=await one('select stage,conversion_method from public.quote_leads where id=$1',[transfer.id]);
  assert.deepEqual(row,{stage:'converted',conversion_method:'manual'});
  await assert.rejects(db.query("select public.admin_update_quote_lead($1,1,'new','Stale change',null,null,false)",[transfer.id]),/Enquiry changed/);
  await db.exec('reset role');
 });
 await t.test('anonymous and content-only staff cannot read or mutate leads',async()=>{
  await db.exec('set role anon');await assert.rejects(db.query('select contact from public.quote_leads'),/permission denied/);await db.exec('reset role');
  await asUser(editor);assert.equal((await db.query('select id from public.quote_leads')).rows.length,0);
  await assert.rejects(db.query("select public.admin_update_quote_lead($1,2,'new','Denied change',null,null,false)",[transfer.id]),/Not authorised/);
  await db.exec('reset role');
 });
 await t.test('MFA is required, token hashes are not exposed, aggregates agree with saved records',async()=>{
  await asUser(owner,'aal1');assert.equal((await db.query('select id from public.quote_leads')).rows.length,0);
  await asUser(owner);await assert.rejects(db.query('select tracking_token_hash from public.quote_leads'),/permission denied/);
  await assert.rejects(db.query('select * from public.quote_outbox'),/permission denied/);
  const summary=(await one('select public.admin_quote_summary() result')).result;assert.equal(summary.converted,2);assert.equal(summary.manual,1);
  await db.exec('reset role');
 });
});
