// No app/worker imports. This helper never sends email, SMS or LiveSign requests.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseEnv} from 'node:util';
import pg from 'pg';
import {ownerEnvironment} from './lib/owner-environment.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const option=name=>process.argv.find(arg=>arg.startsWith('--'+name+'='))?.slice(name.length+3);
const command=process.argv[2]||'check';
const own=parseEnv(await readFile(resolve(root,'.env'),'utf8'));
const quotePath=option('quote-source')||own.QUOTE_PROJECT_PATH;
const quote=quotePath?parseEnv(await readFile(resolve(quotePath,'.env'),'utf8')):{};
const url=quote.SUPABASE_URL||own.NEXT_PUBLIC_SUPABASE_URL,secret=quote.SUPABASE_SECRET_KEY||quote.SUPABASE_SERVICE_ROLE_KEY||own.SUPABASE_SECRET_KEY;
const browser=own.SHARED_SUPABASE_PUBLISHABLE_KEY||own.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if(!url||!secret)throw new Error('The quote project is missing its private Supabase configuration.');
const projectRef=new URL(url).hostname.split('.')[0];
let connection;
const databaseUrl=own.SHARED_SUPABASE_DB_URL||own.SUPABASE_DB_URL;
try{connection=new URL(databaseUrl||'');}catch{throw new Error('Add the owner project Session Pooler URI as SHARED_SUPABASE_DB_URL in the private .env.');}
if(!['postgres:','postgresql:'].includes(connection.protocol)||!connection.password||!connection.hostname.endsWith('.pooler.supabase.com')||decodeURIComponent(connection.username)!=='postgres.'+projectRef)throw new Error('Use the Session Pooler URI belonging to the quote project, including its database password.');
if(!['5432','6543'].includes(connection.port||'5432'))throw new Error('Check the Session Pooler port.');
for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])connection.searchParams.delete(key);
const ca=await readFile(resolve(root,'scripts/certs/supabase-prod-ca-2021.crt'),'utf8');
const db=new pg.Client({connectionString:connection.toString(),ssl:{rejectUnauthorized:true,ca},connectionTimeoutMillis:15000,query_timeout:120000});
const quoteNames=['quote_leads','quote_outbox','quote_rate_limits','quote_sms_suppressions'];
const migrations=(await readdir(resolve(root,'supabase/migrations'))).filter(name=>name.endsWith('.sql')).sort();
const baseline=['202611200001_quote_delivery.sql','202611200002_independent_delivery.sql'];
const text=async name=>readFile(resolve(root,'supabase/migrations',name),'utf8');
// Remove top-level transaction wrappers only, never tokens inside function bodies.
const body=sql=>sql.replace(/^begin;\s*$/gim,'').replace(/^commit;\s*$/gim,'');
try{
 await db.connect();
 const tables=(await db.query("select tablename from pg_tables where schemaname='public'")).rows.map(row=>row.tablename);
 const quotePresent=quoteNames.filter(name=>tables.includes(name));
 if(quotePresent.length!==4)throw new Error('The target is not the complete existing quote project. No changes applied.');
 const existingMain=tables.includes('forms');
 const hasLedger=(await db.query("select to_regclass('supabase_migrations.schema_migrations') is not null as present")).rows[0].present;
 const history=hasLedger?(await db.query('select version from supabase_migrations.schema_migrations')).rows.map(row=>row.version):[];
 if(existingMain&&!history.includes('20261102000000'))throw new Error('Existing main-site tables have no matching migration history. Reconcile them before continuing.');
 if(!existingMain){
  const mainTables=[...(await text(migrations[0])).matchAll(/CREATE TABLE IF NOT EXISTS\s+(?:public\.)?([a-z_]+)/gi)].map(match=>match[1]);
  if(mainTables.some(name=>tables.includes(name)))throw new Error('An unrelated application uses a main-site table name. Resolve the collision before applying migrations.');
  const privateSchema=(await db.query("select exists(select 1 from pg_namespace where nspname='private') present")).rows[0].present;
  if(privateSchema)throw new Error('An existing private schema needs compatibility review before installing the main website.');
  const appFunctions=new Set();
  for(const name of migrations.filter(name=>!baseline.includes(name)&&name<'20261204000000'))for(const match of (await text(name)).matchAll(/create\s+(?:or replace\s+)?function\s+(?:public\.)?([a-z_]+)\s*\(/gi))appFunctions.add(match[1]);
  const collisions=(await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1)",[[...appFunctions]])).rows;
  if(collisions.length)throw new Error('An existing main-site function name needs compatibility review before installation.');
 }
 const columns=(await db.query("select column_name from information_schema.columns where table_schema='public' and table_name='quote_leads'")).rows.map(row=>row.column_name);
 if(!['id','reference','idempotency_key','access_token_hash','contact','consent','fee_snapshot'].every(name=>columns.includes(name)))throw new Error('Quote schema differs from the reviewed baseline.');
 const functions=(await db.query("select p.proname,p.prosrc,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('create_quote_enquiry','claim_quote_job','quote_take_limit','suppress_quote_sms')")).rows;
 if(new Set(functions.map(row=>row.proname)).size!==4)throw new Error('Required quote delivery functions are missing.');
 if(!history.includes('20261204000000')){
  const original=await text(baseline[0]);
  const expected=original.match(/create function public\.create_quote_enquiry\([\s\S]*?as \$\$([\s\S]*?)\$\$/i)?.[1];
  const normal=value=>value.replace(/--[^\n]*/g,'').replace(/\s+/g,' ').trim();
  if(!expected||normal(functions.find(row=>row.proname==='create_quote_enquiry').prosrc)!==normal(expected))throw new Error('The quote save function has custom changes. Review them before extending it.');
 }
 const pending=migrations.filter(name=>!history.includes(name.split('_')[0]));
 console.log(`Target verified: existing quote schema; ${pending.length} migration records to reconcile. Credentials are not displayed.`);
 if(command==='check')console.log('Read-only preflight complete. Use apply to back up affected quote data and add the shared schema.');
 else if(command==='apply'){
  const folder=resolve(root,'.diagnostics/shared-project',new Date().toISOString().replace(/[:.]/g,'-'));await mkdir(folder,{recursive:true});
  await db.query('begin isolation level serializable');
  await db.query('select pg_advisory_xact_lock(63204812)');
  try{
   const backup={format:1,createdAt:new Date().toISOString(),history,functions,tables:{}};
   for(const name of quoteNames){await db.query('lock table public.'+name+' in share row exclusive mode');backup.tables[name]=(await db.query('select * from public.'+name)).rows;}
   await writeFile(resolve(folder,'quote-before.json'),JSON.stringify(backup));
   await writeFile(resolve(folder,'quote-functions-before.sql'),functions.map(row=>row.definition+';').join('\n'));
   await db.query('create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations(version text primary key,statements text[],name text);');
   for(const name of pending){
    const sql=await text(name),version=name.split('_')[0];
    // The owner quote baseline is already installed. Adopt its history instead of
    // replaying CREATE TABLE or resetting/claiming any existing delivery jobs.
    if(!baseline.includes(name))await db.query(body(sql));
    await db.query('insert into supabase_migrations.schema_migrations(version,name,statements) values($1,$2,$3) on conflict(version) do nothing',[version,name.slice(version.length+1,-4),[sql]]);
   }
   await db.query('commit');
   console.log('Shared migrations committed. Private quote backup saved under ignored .diagnostics/shared-project. No existing quote rows removed or sends triggered.');
  }catch(error){await db.query('rollback');throw error;}
 }else if(command==='activate'){
  let browserRole;try{browserRole=JSON.parse(Buffer.from(browser?.split('.')[1]||'','base64url').toString()).role;}catch{}
  if(!browser||!(browser.startsWith('sb_publishable_')||browserRole==='anon')||browser===secret||browser.startsWith('sb_secret_'))throw new Error('Add the matching public/publishable key as SHARED_SUPABASE_PUBLISHABLE_KEY. Never use a server/service-role key.');
  if(!history.includes('20261204000000'))throw new Error('Apply and verify the shared migrations before switching this checkout.');
  const publicHeaders={apikey:browser,Authorization:browser.startsWith('eyJ')?'Bearer '+browser:undefined};
  const response=await fetch(url+'/rest/v1/branches?select=code&limit=1',{headers:Object.fromEntries(Object.entries(publicHeaders).filter(([,value])=>value)),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error('The browser key does not pass the target project public API check.');
  const env=ownerEnvironment(await readFile(resolve(root,'.env'),'utf8'),{url,browserKey:browser,serverKey:secret,databaseUrl});
  await writeFile(resolve(root,'.env'),env);
  console.log('This checkout now targets the shared owner project. Personal Supabase values and temporary migration inputs removed. Encryption key preserved; all outbound main-site delivery disabled. Restart/rebuild before testing.');
 }else throw new Error('Choose check, apply or activate.');
}catch(error){
 // Driver messages can contain connection details. Emit only reviewed errors.
 const safe=error instanceof Error&&!('severity' in error)&&!('code' in error)&&!/[\r\n]/.test(error.message)&&!error.message.includes('postgresql:')&&!error.message.includes('postgres:');
 console.error(safe?error.message:'Shared project operation failed. Credentials and SQL details were withheld; no activation was performed.');process.exitCode=1;
}finally{await db.end().catch(()=>{});}
