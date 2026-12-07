const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const root=path.resolve(__dirname,'..');
function loader(stubs){const cache=new Map();return function load(relative){
 const file=path.resolve(root,relative);if(cache.has(file))return cache.get(file);
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 if(file.endsWith('.mjs'))return require(file);
 const module={exports:{}};cache.set(file,module.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function('module','exports','require',code)(module,module.exports,name=>{
  if(name==='server-only')return {};
  if(Object.hasOwn(stubs,name))return stubs[name];
  if(name.startsWith('.')||name.startsWith('@/')){
   const base=name.startsWith('@/')?path.join(root,'src',name.slice(2)):path.resolve(path.dirname(file),name);
   const target=[base,base+'.ts',base+'.tsx',base+'.json'].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile());
   if(target)return load(path.relative(root,target));
  }
  return require(name);
 });cache.set(file,module.exports);return module.exports;
};}
function database(suppressed=false){const rows=new Map();return {rows,from(table){
 if(table==='conveyancing_cases')return {select(){return this;},eq(){return this;},single:async()=>({data:{suppress_notifications:suppressed},error:null})};
 assert.equal(table,'notification_jobs');return {
  upsert(value){return {select:async()=>{if(rows.has(value.event_key))return {data:[],error:null};rows.set(value.event_key,{...value});return {data:[{id:value.event_key}],error:null};}};},
  update(value){return {eq:async(_key,eventKey)=>{assert(rows.has(eventKey));rows.set(eventKey,{...rows.get(eventKey),...value});return {error:null};}};},
 };
}};}
async function run(){
 const original={...process.env};
 try{
  Object.assign(process.env,{SMTP_HOST:'smtp.example.invalid',SMTP_PORT:'587',SMTP_USER:'fixture-user',SMTP_PASS:'fixture-password',SMTP_FROM:'Raikan <sender@example.invalid>',CLIENT_MAIL_FROM:'',MAIL_TRANSPORT:'smtp',CONVEYANCING_TEST_MODE:'false',NEXT_PUBLIC_APP_URL:'https://example.invalid'});
  let sent=[],options,closed=0,rejectTo='';
  const load=loader({nodemailer:{createTransport(value){options=value;return {sendMail:async message=>{if(message.to===rejectTo){const error=new Error('provider echoed a private password');error.code='EAUTH';throw error;}sent.push(message);return {accepted:[message.to],messageId:'fixture-message'};},close(){closed++;}};}}});
  const mail=load('src/lib/workspace/mail.ts');
  const catalog=load('src/lib/workspace/form-catalog.json').filter(form=>form.slug!=='conveyancing-intake');assert.equal(catalog.length,9);
  const general=catalog.map((form,index)=>mail.buildGeneralFormAdminEmail({submissionId:'general-'+index,formSlug:form.slug,formTitle:form.title,reference:'INTERNAL-'+index,branchCode:'BNE',applicant:{name:'Synthetic Client',email:'client@example.invalid',phone:'0412345678'},answers:Object.fromEntries(form.fields.map(field=>[field.key,'Synthetic '+field.key])),schema:{fields:form.fields}}));
  const data={role:'Purchaser',partyCount:2,parties:[{id:'one',firstName:'Synthetic',lastName:'One',email:'client@example.invalid',dob:'1990-01-01',phoneCountryCode:'+61',mobile:'0412345678',occupation:'Example occupation',addressLine1:'10 Example Road'},{id:'two',firstName:'Synthetic',lastName:'Two',email:'second@example.invalid',phoneCountryCode:'+61',mobile:'0412345679'}],property:{addressLine1:'20 Example Road',suburb:'Example',state:'SA',postcode:'5000'},finance:{mortgageRequired:'Yes',lenderName:'Example Bank',brokerEmail:'broker@example.invalid'},stampDuty:{reliefEligible:'Yes',firstHomeBuyer:'Yes',propertyType:'Brand New Home',contractSignedOnOrAfter6Jul2024:'Yes',underPriceThreshold:'Yes',meetsEligibilityCriteria:'Yes'},declaration:{signatureDataUrl:'',signedName:'Synthetic One',authorityToAct:true,coolingOffAcknowledged:true}};
  const conveyancing=mail.buildConveyancingAdminEmail({submissionId:'conveyancing',reference:'RK-INTERNAL-TEST',data});
  for(const input of [...general,conveyancing]){
   sent=[];const db=database();
   const result=await mail.dispatchSubmissionEmails(db,input);
   const expected=input.formSlug==='conveyancing-intake'?['admin@rcorpo.com','admin1@rcorpo.com','admin2@rcorpo.com']:['r@rcorpo.com','office@rcorpo.com'];
   assert.deepEqual(sent.slice(0,expected.length).map(item=>item.to),expected,input.formSlug);
   assert.equal(result.adminSent,expected.length);assert.equal(result.clientSent,1);assert.equal(result.failed,0);
   const rendered=mail.renderAdminSubmissionHtml(input);
   for(const message of sent.slice(0,expected.length)){assert.equal(message.html,rendered.html);assert.deepEqual(message.attachments,input.inlineImages||[]);assert.equal(message.from,'Raikan <sender@example.invalid>');}
   const receipt=sent.at(-1);assert.equal(receipt.to,'client@example.invalid');assert.equal(receipt.attachments.length,0);assert(!receipt.html.includes('Example occupation'));assert(!receipt.html.includes('Example Bank'));
   if(input.formSlug==='conveyancing-intake'){
    assert(!receipt.subject.includes(input.reference));assert(!receipt.html.includes(input.reference));
    for(const text of ['Synthetic One','Synthetic Two','Example occupation','Example Bank','Meets eligibility criteria','Contract signed on or after 6 July 2024'])assert(sent[0].text.includes(text),text);
   }
   const before=sent.length;await mail.dispatchSubmissionEmails(db,input);assert.equal(sent.length,before,'Repeated submissions must not resend');
   assert([...db.rows.values()].every(row=>row.state==='sent'));
  }
  const racing=database();sent=[];await Promise.all([mail.dispatchSubmissionEmails(racing,general[0]),mail.dispatchSubmissionEmails(racing,general[0])]);assert.equal(sent.length,3,'Concurrent requests must claim one delivery per recipient');
  sent=[];await mail.dispatchSubmissionEmails(database(true),conveyancing);assert.equal(sent.length,0,'Personal test suppression must remain permanent');
  process.env.CONVEYANCING_TEST_MODE='true';const captured=database();await mail.dispatchSubmissionEmails(captured,general[0]);assert.equal(sent.length,0);assert([...captured.rows.values()].every(row=>row.state==='captured'));
  process.env.CONVEYANCING_TEST_MODE='false';await mail.dispatchSubmissionEmails(captured,general[0]);assert.equal(sent.length,0,'Captured historical notifications must not replay');
  rejectTo='r@rcorpo.com';const failed=database();const result=await mail.dispatchSubmissionEmails(failed,{...general[0],submissionId:'failure'});assert.equal(result.failed,1);assert.equal(result.adminSent,1);assert.equal(result.clientSent,1);
  const rejected=[...failed.rows.values()].find(row=>row.state==='failed');assert.equal(rejected.last_error_code,'SMTP_AUTHENTICATION_FAILED');assert(!JSON.stringify([...failed.rows.values()]).includes('private password'));
  assert.equal(options.requireTLS,true);assert.equal(options.secure,false);assert(closed>0);
  console.log('PASS: all ten form routes, complete office messages, private client receipts, concurrent/repeated deduplication, permanent test/capture suppression, per-recipient failure logging and TLS. Mock SMTP/database only; no real messages.');
 }finally{for(const key of Object.keys(process.env))if(!Object.hasOwn(original,key))delete process.env[key];Object.assign(process.env,original);}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
