import {z} from 'zod';
import {requireAdmin} from '@/lib/workspace/access';
import {leadStages} from '@/lib/workspace/leads';
import {checkOrigin,readBoundedJson,errorResponse,HttpError} from '@/lib/workspace/http';
const command=z.object({id:z.uuid(),revision:z.number().int().positive(),stage:z.enum(leadStages),note:z.string().trim().max(2000),assignedTo:z.uuid().nullable(),due:z.iso.datetime({offset:true}).nullable(),paused:z.boolean()}).strict();
export async function POST(request:Request){try{
 checkOrigin(request);
 const {db}=await requireAdmin('leads.manage');
 const input=command.safeParse(await readBoundedJson(request,8192));
 if(!input.success)throw new HttpError(400,'Please check the follow-up details.');
 const value=input.data;
 const {data,error}=await db.rpc('admin_update_quote_lead',{p_id:value.id,p_revision:value.revision,p_stage:value.stage,p_note:value.note,p_assigned:value.assignedTo,p_due:value.due,p_paused:value.paused});
 if(error){
  if(error.code==='40001')throw new HttpError(409,'Another team member updated this enquiry. Reload before saving.');
  if(error.code==='42501')throw new HttpError(403,'You do not have access to this enquiry.');
  if(error.code==='P0001')throw new HttpError(400,'Check the stage and add a note for stage changes. Buying and selling convert when their intake is received.');
  throw new HttpError(503,'The follow-up could not be saved.');
 }
 return Response.json({revision:data},{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return errorResponse(error);}}
