import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {hash} from './session';
import {HttpError} from '@/lib/workspace/http';
export const attributionCookie='rc_quote_attribution';
export async function bindQuoteAttribution(request:Request,db:SupabaseClient,sessionId:string,sessionHash:string){
 const token=request.headers.get('cookie')?.split(';').map(part=>part.trim()).find(part=>part.startsWith(attributionCookie+'='))?.slice(attributionCookie.length+1);
 if(!token||!/^[a-f0-9]{64}$/.test(token))return;
 const {error}=await db.rpc('bind_quote_intake',{p_session:sessionId,p_session_hash:sessionHash,p_tracking_hash:hash(token)});
 if(error?.code==='23505')return 'different_enquiry' as const;
 if(error)throw new HttpError(503,'Your enquiry could not be linked. Please try again.');
}
