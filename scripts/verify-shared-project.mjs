// Read-only verification. No application or delivery-worker imports.
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {parseEnv} from 'node:util';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const env=parseEnv(await readFile(resolve(root,'.env'),'utf8'));
const source=process.argv.find(value=>value.startsWith('--quote-source='))?.slice(15);
const quote=source?parseEnv(await readFile(resolve(source,'.env'),'utf8')):null;
const uri=new URL(env.SUPABASE_DB_URL);
for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])uri.searchParams.delete(key);
const db=new pg.Client({connectionString:uri.toString(),ssl:{rejectUnauthorized:true,ca:await readFile(resolve(root,'scripts/certs/supabase-prod-ca-2021.crt'),'utf8')},connectionTimeoutMillis:10000,query_timeout:15000});
const stable=value=>JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item);
try{
 await db.connect();
 const migrations=(await db.query('select count(*)::int n from supabase_migrations.schema_migrations')).rows[0].n;
 const summary=(await db.query(`select
 (select count(*) from public.forms where status='published')::int as published_forms,
 (select count(*) from public.content_items where status='published')::int as published_content,
 (select count(*) from public.submissions)::int as submissions,
 (select count(*) from public.conveyancing_cases)::int as cases,
 (select count(*) from public.user_roles where role_id='owner')::int as owners`)).rows[0];
 const folders=(await readdir(resolve(root,'.diagnostics/shared-project'))).sort();
 const backup=JSON.parse(await readFile(resolve(root,'.diagnostics/shared-project',folders.at(-1),'quote-before.json'),'utf8'));
 let preserved=true;
 for(const [table,rows]of Object.entries(backup.tables)){
  if(!['quote_leads','quote_outbox','quote_rate_limits','quote_sms_suppressions'].includes(table))throw new Error('Unexpected backup table');
  const current=(await db.query('select * from public.'+table)).rows;
  if(rows.length!==current.length)preserved=false;
  const fields=rows.length?Object.keys(rows[0]):[];
  const originals=new Map(rows.map(row=>[row.id||row.key||row.phone_hash,stable(row)]));
  for(const row of current){const key=row.id||row.key||row.phone_hash;if(originals.get(key)!==stable(Object.fromEntries(fields.map(field=>[field,row[field]]))))preserved=false;}
 }
 const security=(await db.query(`select count(*)::int total,count(*) filter(where rowsecurity)::int protected
 from pg_tables where schemaname='public' and tablename in ('quote_leads','quote_outbox','quote_rate_limits','quote_sms_suppressions','quote_intake_links','quote_lead_activity','submissions','conveyancing_sessions')`)).rows[0];
 const report={at:new Date().toISOString(),sameOwnerProject:quote?env.NEXT_PUBLIC_SUPABASE_URL===quote.SUPABASE_URL:null,migrations,...summary,originalQuoteRowsPreserved:preserved,
 privateTables:security,personalLegacyEnvNamesRemoved:!env.SUPABASE_SERVICE_ROLE_KEY&&!env.SUPABASE_URL&&!env.SHARED_SUPABASE_DB_URL&&!env.SHARED_SUPABASE_PUBLISHABLE_KEY,
 mail:env.MAIL_TRANSPORT,liveSign:env.LIVESIGN_MODE};
 await mkdir(resolve(root,'.diagnostics/lead-tracking'),{recursive:true});
 await writeFile(resolve(root,'.diagnostics/lead-tracking/shared-project-result.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));
 if(report.sameOwnerProject===false||!preserved||security.total!==security.protected||summary.published_forms!==10||!report.personalLegacyEnvNamesRemoved)process.exitCode=1;
}catch(error){console.error('Read-only verification failed: '+String(error.code||error.name));process.exitCode=1;}finally{await db.end().catch(()=>{});}
