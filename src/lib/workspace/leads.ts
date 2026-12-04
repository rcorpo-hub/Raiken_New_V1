import 'server-only';
import {requireAdmin} from './access';
import {HttpError} from './http';

import {leadStages} from './lead-definitions';
export {leadStages,leadService} from './lead-definitions';
export const leadColumns='id,reference,kind,service,choice,contact,callback,callback_time,attribution,created_at,stage,intake_started_at,converted_at,conversion_method,converted_submission_id,assigned_to,next_followup_at,followup_paused,revision';
export type Lead={id:string;reference:string;service:string;choice:string;contact:{name?:string;email?:string;phone?:string};attribution:Record<string,unknown>;created_at:string;stage:string;intake_started_at:string|null;converted_at:string|null;conversion_method:string|null;converted_submission_id:string|null;assigned_to:string|null;next_followup_at:string|null;followup_paused:boolean;revision:number};
export async function listLeads({stage='',service='',search='',page=1,due=false}:{stage?:string;service?:string;search?:string;page?:number;due?:boolean}={}){
 const {db}=await requireAdmin('leads.read');
 const current=Math.max(1,Math.min(100000,Math.trunc(page)||1));
 let query=db.from('quote_leads').select(leadColumns,{count:'exact'}).eq('kind','quote').eq('tracking_enabled',true).order('created_at',{ascending:false});
 if(leadStages.includes(stage as typeof leadStages[number]))query=query.eq('stage',stage);
 if(['buy','sell','buy-sell','transfer','other'].includes(service))query=query.eq('service',service);
 if(search)query=query.ilike('reference',`%${search.replace(/[%_\\]/g,'').slice(0,80)}%`);
 if(due)query=query.lte('next_followup_at',new Date().toISOString()).eq('followup_paused',false).not('stage','in','(converted,not_converted)');
 const [rows,totals]=await Promise.all([query.range((current-1)*25,current*25-1),db.rpc('admin_quote_summary')]);
 if(rows.error||totals.error)throw new HttpError(503,'Lead tracking is not ready. Check the shared database migration.');
 return {rows:(rows.data||[]) as unknown as Lead[],count:rows.count||0,page:current,summary:totals.data as {generated:number;started:number;converted:number;manual:number;due:number}};
}
export async function getLead(id:string){
 const {db}=await requireAdmin('leads.read');
 const [{data,error},{data:activity,error:historyError}]=await Promise.all([
  db.from('quote_leads').select(leadColumns).eq('id',id).eq('kind','quote').eq('tracking_enabled',true).maybeSingle(),
  db.from('quote_lead_activity').select('id,kind,stage_from,stage_to,note,created_at,actor_id,actor_name').eq('lead_id',id).order('created_at',{ascending:false}).limit(100),
 ]);
 if(error||historyError)throw new HttpError(503,'This enquiry could not be loaded.');
 return {lead:data as unknown as Lead|null,activity:activity||[]};
}
