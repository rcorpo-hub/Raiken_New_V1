import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEnv} from 'node:util';
import {ownerEnvironment} from '../scripts/lib/owner-environment.mjs';
test('owner activation removes personal and temporary credentials without losing app encryption/configuration',()=>{
 const original=`NEXT_PUBLIC_SUPABASE_URL=personal-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=personal-public-key
SUPABASE_SERVICE_ROLE_KEY=personal-old-secret
SUPABASE_SECRET_KEY=personal-duplicate-secret
SUPABASE_DB_URL=personal-db-uri
SUPABASE_URL=personal-url-alias
SHARED_SUPABASE_DB_URL=temporary-migration-uri
SHARED_SUPABASE_PUBLISHABLE_KEY=temporary-public-input
QUOTE_PROJECT_PATH=temporary-quote-path
LOCAL_WORKSPACE_TEST=true
ENCRYPTION_MASTER_KEY=preserved-application-key
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
MAIL_TRANSPORT=smtp
LIVESIGN_MODE=live
CONVEYANCING_EMAIL_ENABLED=true
`;
 const rewritten=ownerEnvironment(original,{url:'https://owner.example.invalid',browserKey:'sb_publishable_fixture',serverKey:'sb_secret_fixture',databaseUrl:'postgresql://owner:fixture@pooler.example.invalid/postgres'});
 assert(!rewritten.includes('personal-'));assert(!rewritten.includes('temporary-'));
 const env=parseEnv(rewritten);
 assert.equal(env.NEXT_PUBLIC_SUPABASE_URL,'https://owner.example.invalid');assert.equal(env.SUPABASE_SECRET_KEY,'sb_secret_fixture');
 assert.equal(env.ENCRYPTION_MASTER_KEY,'preserved-application-key');assert.equal(env.NEXT_PUBLIC_APP_URL,'http://127.0.0.1:3000');
 assert.equal(env.MAIL_TRANSPORT,'capture');assert.equal(env.LIVESIGN_MODE,'disabled');assert.equal(env.CONVEYANCING_EMAIL_ENABLED,'false');
 for(const key of ['SHARED_SUPABASE_DB_URL','SHARED_SUPABASE_PUBLISHABLE_KEY','QUOTE_PROJECT_PATH','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_URL','LOCAL_WORKSPACE_TEST'])assert.equal(env[key],undefined);
 assert.equal(ownerEnvironment(rewritten,{url:env.NEXT_PUBLIC_SUPABASE_URL,browserKey:env.NEXT_PUBLIC_SUPABASE_ANON_KEY,serverKey:env.SUPABASE_SECRET_KEY,databaseUrl:env.SUPABASE_DB_URL}),rewritten);
});
test('duplicate assignments and newline injection cannot retain or add credential variables',()=>{
 const owner={url:'https://owner.example.invalid',browserKey:'public-fixture',serverKey:'private-fixture',databaseUrl:'db-fixture'};
 const out=ownerEnvironment('SUPABASE_SECRET_KEY=first-personal-key\n SUPABASE_SECRET_KEY =second-personal-key\n',owner);
 assert(!out.includes('personal-key'));assert.equal(parseEnv(out).SUPABASE_SECRET_KEY,'private-fixture');
 assert.throws(()=>ownerEnvironment('',{...owner,serverKey:'private\nNEXT_PUBLIC_SECRET=bad'}),/Invalid owner environment/);
});
