import 'server-only';
import {randomUUID} from 'node:crypto';
import {AUSTRALIA_COUNTRY_CODE_ID,type CountryPhoneCode,type EnvelopeOptions} from './livesign-payload';
export type ProviderEnvelope={id:string;status?:string;partnerReference?:string;customers?:Array<Record<string,any>>;aml?:{status?:string;riskRating?:string}};
export interface VerificationProvider{
 options:Omit<EnvelopeOptions,'countryCodes'>;
 prepare?():Promise<void>;
 countryCodes():Promise<CountryPhoneCode[]>;
 create(payload:unknown):Promise<ProviderEnvelope>;
 start(id:string):Promise<void>;
 get(id:string):Promise<ProviderEnvelope>;
 find(reference:string):Promise<ProviderEnvelope|null>;
}
export class ProviderError extends Error{
 constructor(public code:string,public retryable=false,public ambiguous=false){super(code);}
}
const uuid=/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
export function liveSignProvider():VerificationProvider|null{
 // Explicit disabled mode always wins; otherwise credentials activate the original flow.
 if(process.env.LIVESIGN_MODE==='disabled'||!process.env.LIVESIGN_API_KEY)return null;
 const key=process.env.LIVESIGN_API_KEY,partner=process.env.LIVESIGN_PARTNER_ID||'';
 if(partner&&(!uuid.test(partner)||/^0{8}-/.test(partner)))throw new ProviderError('LIVESIGN_CONFIGURATION_REQUIRED');
 const base=new URL(process.env.LIVESIGN_BASE_URL||'https://api.web.live-sign.com');
 if(base.origin!=='https://api.web.live-sign.com')throw new ProviderError('LIVESIGN_CONFIGURATION_REQUIRED');
 async function request(path:string,method='GET',body?:unknown){
  let response:Response;
  try{response=await fetch(new URL(path,base),{method,headers:{'X-API-KEY':key!,'X-Request-Id':randomUUID(),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(35000),cache:'no-store',redirect:'error'});}
  catch{throw new ProviderError('LIVESIGN_CONNECTION_ERROR',true,method!=='GET');}
  if(!response.ok)throw new ProviderError('LIVESIGN_HTTP_'+response.status,response.status===429||response.status>=500,method!=='GET'&&response.status>=500);
  const text=await response.text();if(text.length>2000000)throw new ProviderError('LIVESIGN_INVALID_RESPONSE',false,method!=='GET');
  if(!text)return null;
  try{return JSON.parse(text);}catch{throw new ProviderError('LIVESIGN_INVALID_RESPONSE',false,method!=='GET');}
 }
 function envelope(raw:any):ProviderEnvelope{if(!uuid.test(raw?.id||''))throw new ProviderError('LIVESIGN_INVALID_RESPONSE');return raw;}
 const timeZones:Record<string,string>={'Australia/Adelaide':'Cen. Australia Standard Time','Australia/Brisbane':'E. Australia Standard Time','Australia/Perth':'W. Australia Standard Time'};
 const zone=process.env.LIVESIGN_TIMEZONE||'Cen. Australia Standard Time';
 const options:Omit<EnvelopeOptions,'countryCodes'>={partnerId:partner,productPackageType:process.env.LIVESIGN_PRODUCT_PACKAGE||'AMLWithVoi',voiProductId:Number(process.env.LIVESIGN_VOI_PRODUCT_ID||1),timeZone:timeZones[zone]||zone};
 return {
  options,
  async prepare(){
   if(options.partnerId)return;
   const page=await request('/api/Envelopes?take=10&orderBy=CreatedOn&orderDesc=true');
   const found=(page?.results||[]).find((row:any)=>uuid.test(row?.partnerId||'')&&!/^0{8}-/.test(row.partnerId));
   if(!found)throw new ProviderError('LIVESIGN_PARTNER_ID_REQUIRED');
   options.partnerId=found.partnerId;
  },
  async countryCodes(){return [{id:AUSTRALIA_COUNTRY_CODE_ID,phoneCode:'61',countryCode:'AU'}];},
  async create(payload){return envelope(await request('/api/Envelopes/express','POST',payload));},
  async start(id){await request('/api/Envelopes/'+id+'/start','POST');},
  async get(id){return envelope(await request('/api/Envelopes/'+id));},
  async find(reference){const raw=await request('/api/Envelopes?take=10&orderBy=CreatedOn&orderDesc=true&query='+encodeURIComponent(reference));const rows=Array.isArray(raw)?raw:raw?.items||raw?.data||raw?.results||[];if(!Array.isArray(rows))throw new ProviderError('LIVESIGN_INVALID_RESPONSE');const matches=rows.filter((r:any)=>r.partnerReference===reference);if(matches.length>1)throw new ProviderError('LIVESIGN_MULTIPLE_REQUESTS');return matches.length?this.get(envelope(matches[0]).id):null;},
 };
}
