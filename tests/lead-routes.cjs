const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const {createHash}=require('node:crypto');
const {NextRequest}=require('next/server');
const root=path.resolve(__dirname,'..');
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
function load(file,stubs){const module={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('module','exports','require',code)(module,module.exports,name=>name==='server-only'?{}:Object.hasOwn(stubs,name)?stubs[name]:require(name));return module.exports;}
const hash=value=>createHash('sha256').update(value).digest('hex');
async function run(){
 const {bindQuoteAttribution}=load('src/lib/conveyancing/attribution.ts',{'./session':{hash},'@/lib/workspace/http':{HttpError}});
 let calls=[];const db={rpc:async(name,args)=>{calls.push({name,args});return {data:true,error:null};}};
 await bindQuoteAttribution(new Request('http://test/api'),db,'session','owner');assert.equal(calls.length,0);
 const token='a'.repeat(64),request=new Request('http://test/api',{headers:{cookie:'rc_quote_attribution='+token}});
 await bindQuoteAttribution(request,db,'session','owner');assert.equal(calls[0].args.p_tracking_hash,hash(token));assert.notEqual(calls[0].args.p_tracking_hash,token);
 assert.equal(await bindQuoteAttribution(request,{rpc:async()=>({error:{code:'23505'}})},'session','owner'),'different_enquiry');
 await assert.rejects(bindQuoteAttribution(request,{rpc:async()=>({error:{code:'unavailable'}})},'session','owner'),error=>error.status===503);
 const redirect=load('src/app/r/[token]/route.ts',{'@/lib/conveyancing/attribution':{attributionCookie:'rc_quote_attribution'}});
 const response=await redirect.GET(new NextRequest('https://rcorpo.com/r/'+token),{params:Promise.resolve({token})});
 assert.equal(response.headers.get('location'),'https://rcorpo.com/nc');assert.equal(response.headers.get('referrer-policy'),'no-referrer');
 const cookie=response.headers.get('set-cookie');assert(cookie.includes('HttpOnly'));assert(cookie.includes('Secure'));assert(cookie.includes('Path=/api/conveyancing'));assert(!response.headers.get('location').includes(token));
 const invalid=await redirect.GET(new NextRequest('https://rcorpo.com/r/invalid'),{params:Promise.resolve({token:'invalid'})});assert.equal(invalid.headers.get('set-cookie'),null);
 const newId='11111111-1111-4111-8111-111111111111',oldId='22222222-2222-4222-8222-222222222222';
 let inserted=false,decrypted=false;
 const fakeDb={from:table=>table==='forms'?{select(){return this;},eq(){return this;},async maybeSingle(){return {data:{current_version_id:newId},error:null};}}:{async insert(){inserted=true;return {error:null};}}};
 const route=load('src/app/api/conveyancing/session/route.ts',{
  '@/lib/supabase/privileged':{createPrivilegedClient:()=>fakeDb},
  '@/lib/workspace/http':{HttpError,checkOrigin:()=>{},readBoundedJson:request=>request.json(),errorResponse:error=>Response.json({error:error.message},{status:error.status||503})},
  '@/lib/workspace/encryption':{encryptAnswers:()=>{},decryptAnswers:()=>{decrypted=true;return {private:'old answers'};}},
  '@/lib/conveyancing/schema':{sessionInput:{}},
  '@/lib/conveyancing/session':{ownedSession:async()=>({db:fakeDb,session:{id:oldId,answers_ciphertext:'old'},credential:{tokenHash:'owned'}}),sessionCredential:()=>({id:oldId}),newCredential:()=>({token:'f'.repeat(64),tokenHash:'new hash'}),sessionCookie:'rc_conveyancing_session',throttle:async()=>{}},
  '@/lib/conveyancing/attribution':{bindQuoteAttribution:async(_request,_db,id)=>id===oldId?'different_enquiry':undefined},
 });
 const started=await route.POST(new Request('http://127.0.0.1:3000/api/conveyancing/session',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}));
 const result=await started.json();assert.equal(started.status,200);assert(inserted);assert.equal(decrypted,false);assert.equal(result.formData,null);assert.notEqual(result.id,oldId);assert(started.headers.get('set-cookie').includes('HttpOnly'));
 console.log('PASS: scoped redirect cookies, hashed attribution, fail-safe binding and separate drafts for different enquiry links. No database/network/provider calls.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
