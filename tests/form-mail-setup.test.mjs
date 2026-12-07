import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEnv} from 'node:util';
import {formMailConfig,formMailTransportOptions} from '../src/lib/workspace/mail-config.mjs';
import {prepareFormMailActivation} from '../scripts/lib/form-mail-setup.mjs';

const env={SMTP_HOST:'smtp.example.invalid',SMTP_PORT:'587',SMTP_USER:'fixture-user',SMTP_PASS:'fixture-password',SMTP_FROM:'Raikan <sender@example.invalid>',MAIL_TRANSPORT:'capture',CONVEYANCING_TEST_MODE:'true'};
test('sender must be explicit; missing fields never enable delivery',()=>{
 const config=formMailConfig({MAIL_TRANSPORT:'smtp',MAIL_FROM_ADDRESS:'not-chosen@example.invalid'});
 assert.equal(config.ready,false);assert.equal(config.enabled,false);assert(config.missing.includes('SMTP_FROM'));
 assert.equal(formMailConfig({...env,MAIL_TRANSPORT:'smtp',CONVEYANCING_TEST_MODE:'false'}).enabled,true);
 assert.equal(formMailConfig({...env,MAIL_TRANSPORT:'smtp'}).enabled,false);
});
test('sender/header and transport validation rejects malformed configuration',()=>{
 for(const SMTP_FROM of ['One <a@example.invalid','a@example.invalid>','a@example.invalid, b@example.invalid','a@example.invalid\r\nBcc: stranger@example.invalid'])assert.equal(formMailConfig({...env,SMTP_FROM}).ready,false);
 assert.equal(formMailConfig({...env,SMTP_HOST:'https://smtp.example.invalid'}).ready,false);
 assert.equal(formMailConfig({...env,SMTP_PORT:'0'}).ready,false);
 assert.equal(formMailConfig({...env,SMTP_PORT:'70000'}).ready,false);
 const tls=formMailTransportOptions(formMailConfig({...env,SMTP_PORT:'465'}));assert.equal(tls.secure,true);assert.equal(tls.requireTLS,false);
});
test('activation verifies first, changes only delivery flags and never sends email',async()=>{
 const text=Object.entries({...env,UNRELATED_SETTING:'keep',ENCRYPTION_MASTER_KEY:'fixture-encryption-value'}).map(([key,value])=>key+'='+JSON.stringify(value)).join('\n')+'\nMAIL_TRANSPORT=capture\n';
 let verified=false,closed=false;
 const next=await prepareFormMailActivation(text,()=>({async verify(){verified=true;},close(){closed=true;},sendMail(){throw Error('Must not send');}}));
 const values=parseEnv(next);assert(verified&&closed);assert.equal(values.MAIL_TRANSPORT,'smtp');assert.equal(values.CONVEYANCING_TEST_MODE,'false');assert.equal(values.ENCRYPTION_MASTER_KEY,'fixture-encryption-value');assert.equal(values.SMTP_PASS,env.SMTP_PASS);assert.equal(values.UNRELATED_SETTING,'keep');
 assert.equal(next.match(/^MAIL_TRANSPORT=/gm).length,1);
});
test('incomplete or failed setup cannot activate or reveal provider errors',async()=>{
 let created=false;
 await assert.rejects(prepareFormMailActivation('MAIL_TRANSPORT=capture',()=>{created=true;}),/Sender setup incomplete/);assert.equal(created,false);
 const text=Object.entries(env).map(([key,value])=>key+'='+JSON.stringify(value)).join('\n');let closed=false;
 await assert.rejects(prepareFormMailActivation(text,()=>({async verify(){throw Error('sensitive provider detail');},close(){closed=true;}})),error=>error.message.includes('SMTP connection/authentication failed')&&!error.message.includes('sensitive provider detail'));assert(closed);
});
