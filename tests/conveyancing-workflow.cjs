const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
function load(file,stubs={}){
 const module={exports:{}};
 const code=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 new Function('module','exports','require',code)(module,module.exports,name=>name==='server-only'?{}:Object.hasOwn(stubs,name)?stubs[name]:require(name));
 return module.exports;
}
const payload=load('src/lib/conveyancing/livesign-payload.ts');
const {liveSignProvider,ProviderError}=load('src/lib/conveyancing/provider.ts',{'./livesign-payload':payload});
const hash=value=>createHash('sha256').update(value).digest('hex');
async function run(){
 const originalFetch=global.fetch,environment={...process.env};
 const mailConfig=await import('../src/lib/workspace/mail-config.mjs');
 try{
  process.env.LIVESIGN_API_KEY='synthetic-test-key';process.env.LIVESIGN_PARTNER_ID='11111111-1111-4111-8111-111111111111';
  delete process.env.LIVESIGN_WEBHOOK_SECRET;delete process.env.NEXT_PUBLIC_APP_URL;delete process.env.LIVESIGN_BASE_URL;
  process.env.LIVESIGN_MODE='disabled';assert.equal(liveSignProvider(),null);
  delete process.env.LIVESIGN_MODE;
  let calls=[];const envelopeId='22222222-2222-4222-8222-222222222222';
  global.fetch=async(url,options)=>{calls.push({url:new URL(url),options});return Response.json(calls.length===1?{results:[{id:envelopeId,partnerReference:'RK test & ref'}]}:{id:envelopeId,status:'SentToClient'});};
  const provider=liveSignProvider();assert(provider);assert.equal(provider.options.webhookUrl,undefined);
  assert.deepEqual(await provider.countryCodes(),[{id:13,phoneCode:'61',countryCode:'AU'}]);assert.equal(calls.length,0);
  await provider.find('RK test & ref');
  assert.equal(calls[0].url.searchParams.get('query'),'RK test & ref');assert.equal(calls[0].url.searchParams.get('take'),'10');assert.equal(calls[0].url.searchParams.get('orderBy'),'CreatedOn');assert.equal(calls[0].url.searchParams.has('search'),false);
  assert.equal(calls[1].url.pathname,'/api/Envelopes/'+envelopeId);
  global.fetch=async()=>Response.json({results:[{id:envelopeId,partnerReference:'same'},{id:envelopeId,partnerReference:'same'}]});
  await assert.rejects(provider.find('same'),error=>error.code==='LIVESIGN_MULTIPLE_REQUESTS');
  delete process.env.LIVESIGN_PARTNER_ID;
  global.fetch=async()=>Response.json({results:[{partnerId:'11111111-1111-4111-8111-111111111111'}]});
  const discovered=liveSignProvider();await discovered.prepare();assert.equal(discovered.options.partnerId,'11111111-1111-4111-8111-111111111111');
  const callback=load('src/app/api/conveyancing/livesign/webhook/route.ts');assert.equal(callback.POST().status,410);
  let rpcCalls=0;
  const statusRoute=load('src/app/api/admin/conveyancing/status/route.ts',{
   '@/lib/workspace/access':{requireAdmin:async()=>({db:{rpc:async()=>{rpcCalls++;return {data:null,error:{code:'40001'}};}}})},
   '@/lib/workspace/http':{checkOrigin:()=>{},readBoundedJson:request=>request.json(),errorResponse:error=>Response.json({error:error.message},{status:error.status||503}),HttpError:class extends Error{constructor(status,message){super(message);this.status=status;}}},
  });
  const statusInput={id:envelopeId,revision:0,people:[{partyId:'p1',status:'verified'}],aml:'proceeding',risk:'Low',note:'Checked in portal'};
  const post=value=>statusRoute.POST(new Request('https://example.invalid/api/admin/conveyancing/status',{method:'POST',body:JSON.stringify(value)}));
  assert.equal((await post({...statusInput,note:''})).status,400);assert.equal(rpcCalls,0);
  assert.equal((await post(statusInput)).status,409);assert.equal(rpcCalls,1);

  const {runConveyancingJobs}=load('src/lib/conveyancing/worker.ts',{
   '@/lib/supabase/privileged':{createPrivilegedClient:()=>{throw Error('Must not use real database');}},
   '@/lib/workspace/encryption':{decryptAnswers:()=>({role:'Purchaser',parties:[{id:'p1',firstName:'Synthetic',lastName:'Test',email:'test@example.invalid',dob:'1990-01-01',phoneCountryCode:'+61',mobile:'0412345678'}],property:{},finance:{}})},
   './session':{hash},'./livesign-payload':payload,'./provider':{liveSignProvider,ProviderError},'./mail':{sendConveyancingMail:()=>{throw Error('Must not send real mail');}},
  });
  for(const kind of ['sync','sent','verified','received','firm_received','firm_status']){
   let claimed=false,providerCalled=false,mailCalled=false,patch;
   const job={id:'job',submission_id:'submission',kind:kind==='sync'?'sync':'email',payload:{kind},event_key:'old',attempts:1,lease_token:'lease'};
   const db={rpc:async()=>({data:claimed?[]:(claimed=true,[job]),error:null}),from:table=>{
    assert(['conveyancing_sessions','conveyancing_jobs'].includes(table));
    const query={select(){return this;},lt(){return this;},not(){return this;},limit:async()=>({data:[],error:null}),update(value){patch=value;return this;},eq(){return this;},then(resolve){resolve({error:null});}};return query;
   }};
   await runConveyancingJobs(1,{db,provider:{get:()=>{providerCalled=true;}},sendMail:()=>{mailCalled=true;}});
   assert.equal(providerCalled,false);assert.equal(mailCalled,false);assert.equal(patch.state,'done');
  }
  for(const phase of ['queued','creating','isolated-test']){
   let claimed=false,creates=0,starts=0,finds=0;const writes=[],queued=[];
   const isolated=phase==='isolated-test';
   if(isolated)process.env.CONVEYANCING_TEST_MODE='true';
   const record={send_phase:isolated?'queued':phase,livesign_envelope_id:null,verification_status:'verified',suppress_notifications:isolated};
   const job={id:'send-job',submission_id:'submission',kind:'send',payload:{},event_key:'send',attempts:1,lease_token:'lease'};
   const db={rpc:async(name)=>{assert.equal(name,isolated?'claim_conveyancing_submission_jobs':'claim_conveyancing_jobs');return {data:claimed?[]:(claimed=true,[job]),error:null};},from:table=>{
    const query={select(){return this;},eq(){return this;},lt(){return this;},not(){return this;},limit:async()=>({data:[],error:null}),single:async()=>({data:table==='conveyancing_cases'?record:{reference:'TEST',form_version_id:'v1'},error:null}),update(value){writes.push({table,value});return this;},upsert(value){queued.push({table,value});return this;},then(resolve){resolve({error:null});}};return query;
   }};
   const provider={options:{partnerId:'11111111-1111-4111-8111-111111111111',productPackageType:'AMLWithVoi',voiProductId:1,timeZone:'Cen. Australia Standard Time'},countryCodes:async()=>[{id:13,phoneCode:'61'}],create:async(body)=>{creates++;assert.equal(body.envelope.webhookCallback,undefined);return {id:envelopeId,status:'Draft'};},start:async()=>{starts++;},find:async()=>{finds++;return {id:envelopeId,status:'SentToClient'};}};
   if(isolated){const blocked=await runConveyancingJobs(1,{db,provider,sendMail:()=>{throw Error('Unexpected email');}});assert.equal(blocked.processed,0);assert.equal(claimed,false);}
   await runConveyancingJobs(1,{db,provider,sendMail:()=>{throw Error('Unexpected email');}},isolated?'submission':undefined);
   assert.equal(creates,phase==='queued'||isolated?1:0);assert.equal(starts,phase==='queued'||isolated?1:0);assert.equal(finds,phase==='creating'?1:0);
   assert(writes.some(w=>w.table==='conveyancing_cases'&&w.value.send_status==='sent'));
   assert(!writes.some(w=>Object.hasOwn(w.value,'verification_status')));
   assert(queued.every(q=>q.table!=='conveyancing_jobs'||q.value.kind==='email'&&q.value.payload.kind.startsWith('firm_')));
   if(isolated){assert(!queued.some(q=>q.table==='conveyancing_jobs'));delete process.env.CONVEYANCING_TEST_MODE;}
  }
  const Editor=load('src/components/admin/ConveyancingStatusEditor.tsx',{'next/navigation':{useRouter:()=>({refresh(){}})}}).default;
  const html=require('react-dom/server').renderToStaticMarkup(require('react').createElement(Editor,{id:envelopeId,revision:0,people:[{partyId:'p1',name:'Synthetic Person',status:'unverified'}],aml:'',risk:''}));
  assert.match(html,/Save verification status/);assert.match(html,/Synthetic Person/);assert.match(html,/Saving updates our dashboard only/);assert(!html.includes('Check LiveSign status'));
  // The only customer email is the existing receipt, claimed before delivery.
  process.env.MAIL_TRANSPORT='capture';
  const mail=load('src/lib/workspace/mail.ts',{'./mail-config.mjs':mailConfig,'./form-catalog.json':[],'./submission-answers':{answerText:String,buildAnswerRows:()=>[],readableField:value=>value}});
  const seen=new Set();let customerClaims=0;
  const db={from:table=>table==='conveyancing_cases'?{select(){return this;},eq(){return this;},single:async()=>({data:{suppress_notifications:false},error:null})}:({upsert(row,options){const fresh=!seen.has(row.event_key);seen.add(row.event_key);if(row.payload_json.kind==='client'&&row.state==='captured'&&fresh)customerClaims++;return {select:async()=>({data:fresh?[{id:'claim'}]:[],error:null}),then(resolve){resolve({error:null});}};}})};
  const input={submissionId:'submission',formSlug:'conveyancing-intake',formTitle:'Conveyancing form',reference:'TEST',applicant:{name:'Synthetic',email:'test@example.invalid'},sections:[]};
  await mail.dispatchSubmissionEmails(db,input);await mail.dispatchSubmissionEmails(db,input);assert.equal(customerClaims,1);
  process.env.CONVEYANCING_TEST_MODE='true';process.env.MAIL_TRANSPORT='smtp';process.env.SMTP_HOST='smtp.example.invalid';process.env.SMTP_USER='synthetic';process.env.SMTP_PASS='synthetic';process.env.SMTP_FROM='sender@example.invalid';
  const guardedMail=load('src/lib/workspace/mail.ts',{'./mail-config.mjs':mailConfig,'./form-catalog.json':[],'./submission-answers':{answerText:String,buildAnswerRows:()=>[],readableField:value=>value},nodemailer:{createTransport(){throw Error('Test mode attempted SMTP');}}});
  const guarded=await guardedMail.dispatchSubmissionEmails(db,{...input,submissionId:'guarded-submission'});assert.equal(guarded.mode,'captured');assert.equal(guarded.adminSent,0);assert.equal(guarded.clientSent,0);
  delete process.env.CONVEYANCING_TEST_MODE;
  const privateReference='RK-PRIVATE-REFERENCE-123';
  for(const role of ['Purchaser','Vendor']){
   const request=payload.buildEnvelopePayload({matterReference:privateReference,role,parties:[],property:{addressLine1:'10 Example Road',suburb:'Example'},finance:{}},{partnerId:'11111111-1111-4111-8111-111111111111',countryCodes:[],productPackageType:'AMLWithVoi',voiProductId:1,timeZone:'Cen. Australia Standard Time'});
   assert.equal(request.envelope.partnerReference,privateReference);
   assert(!request.envelope.name.includes(privateReference));assert(!request.envelope.description.includes(privateReference));
   assert.match(request.envelope.name,role==='Vendor'?/^Sale: /:/^Purchase: /);
  }
  const privateReceipt=mail.renderClientReceiptHtml({formTitle:'Conveyancing form',reference:privateReference,showReference:false,clientName:'Synthetic'});
  for(const value of Object.values(privateReceipt)){assert(!value.includes(privateReference));assert(!/reference number/i.test(value));}
  const Success=load('src/conveyancing/components/SubmissionSuccess.tsx',{'./form/ReviewStep':{RaikanDetails:()=>null}}).SubmissionSuccess;
  const receiptMarkup=require('react-dom/server').renderToStaticMarkup(require('react').createElement(Success,{response:{success:true,matterReference:privateReference,emailDispatched:false,clientEmail:'personal@example.invalid',message:'Saved'},formData:{parties:[{email:'personal@example.invalid'}]},onStartAnother(){}}));
  assert(!receiptMarkup.includes(privateReference));assert(!receiptMarkup.includes('Your reference'));assert(!receiptMarkup.includes('Keep your reference'));assert.match(receiptMarkup,/received your form/);
  const receipt=mail.renderClientReceiptHtml({formTitle:'Conveyancing form',reference:'TEST',clientName:'Synthetic'});
  assert.match(receipt.text,/submitted successfully/);assert.doesNotMatch(receipt.text,/sent to LiveSign|identity has been verified/i);
  console.log('PASS: credential activation/disabled override, no callback dependency, fixed AU codes, original recovery query, duplicate rejection, Partner ID discovery, retired callback, old customer/sync jobs suppressed, one receipt claim. No network, SMTP or real database used.');
 }finally{global.fetch=originalFetch;for(const key of Object.keys(process.env))if(!Object.hasOwn(environment,key))delete process.env[key];Object.assign(process.env,environment);}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
