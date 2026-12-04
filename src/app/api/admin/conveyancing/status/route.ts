import {z} from 'zod';
import {requireAdmin} from '@/lib/workspace/access';
import {checkOrigin,readBoundedJson,errorResponse,HttpError} from '@/lib/workspace/http';

const input=z.object({id:z.uuid(),revision:z.number().int().nonnegative(),people:z.array(z.object({partyId:z.string().min(1).max(80),status:z.enum(['unverified','verified','failed','needs_review'])}).strict()).min(1).max(6),aml:z.enum(['','pending','in_progress','needs_review','proceeding','not_proceeding']),risk:z.enum(['','Low','Medium','High']),note:z.string().trim().min(1).max(2000)}).strict();
export async function POST(request:Request){try{
 checkOrigin(request);
 const {db}=await requireAdmin('submissions.review');
 const parsed=input.safeParse(await readBoundedJson(request,8192));
 if(!parsed.success)throw new HttpError(400,'Check the statuses and add a note explaining your update.');
 const value=parsed.data;
 const {data,error}=await db.rpc('admin_record_conveyancing_status',{p_id:value.id,p_revision:value.revision,p_people:value.people,p_aml:value.aml,p_risk:value.risk,p_note:value.note});
 if(error){
  if(error.code==='40001')throw new HttpError(409,'Another team member updated this matter. Reload before saving.');
  if(error.code==='42501')throw new HttpError(403,'You do not have access to update this matter.');
  if(error.code==='P0001')throw new HttpError(400,'Check every person on this matter and add a note.');
  throw new HttpError(503,'The verification status could not be saved.');
 }
 return Response.json({revision:data},{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return errorResponse(error);}}
