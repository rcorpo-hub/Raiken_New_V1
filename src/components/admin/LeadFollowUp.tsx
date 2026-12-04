'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {leadStages} from '@/lib/workspace/lead-definitions';
import {readable} from '@/lib/workspace/config';
import type {Lead} from '@/lib/workspace/leads';

function localTime(value:string|null){if(!value)return '';const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
export default function LeadFollowUp({lead,staff}:{lead:Lead;staff:{id:string;display_name:string}[]}){
 const router=useRouter();
 const [stage,setStage]=useState(lead.stage),[assigned,setAssigned]=useState(lead.assigned_to||''),[due,setDue]=useState(localTime(lead.next_followup_at)),[paused,setPaused]=useState(lead.followup_paused),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const automatic=['buy','sell','buy-sell'].includes(lead.service);
 async function save(event:React.FormEvent){event.preventDefault();setBusy(true);setError('');try{
  const response=await fetch('/api/admin/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:lead.id,revision:lead.revision,stage,note,assignedTo:assigned||null,due:due?new Date(due).toISOString():null,paused})});
  const result=await response.json();if(!response.ok)throw new Error(result.error||'Please try again.');
  setNote('');router.refresh();
 }catch(error){setError(error instanceof Error?error.message:'The follow-up could not be saved.');}finally{setBusy(false);}}
 return <form className="admin-panel admin-editor" onSubmit={save}><h2>Team follow-up</h2><p className="admin-muted">{automatic?'This enquiry converts automatically when its linked intake is received.':'Your team manages this enquiry and confirms conversion here.'}</p>
  {error&&<p className="admin-alert admin-alert-error" role="alert">{error}</p>}
  <label className="admin-field">Stage<select value={stage} onChange={event=>setStage(event.target.value)} disabled={lead.conversion_method==='intake'}>{leadStages.filter(value=>value!=='converted'||!automatic||lead.stage==='converted').map(value=><option key={value} value={value}>{readable(value)}</option>)}</select></label>
  <label className="admin-field">Assigned team member<select value={assigned} onChange={event=>setAssigned(event.target.value)}><option value="">Unassigned</option>{staff.map(person=><option key={person.id} value={person.id}>{person.display_name}</option>)}</select></label>
  <label className="admin-field">Next follow-up (your local time)<input type="datetime-local" value={due} onChange={event=>setDue(event.target.value)} disabled={['converted','not_converted'].includes(stage)}/></label>
  <label className="admin-lead-check"><input type="checkbox" checked={paused} onChange={event=>setPaused(event.target.checked)}/>Pause follow-ups</label>
  <label className="admin-field">Private note<textarea rows={4} maxLength={2000} value={note} onChange={event=>setNote(event.target.value)} required={stage!==lead.stage} placeholder="What happened, and what is the next step?"/></label>
  <p className="admin-small admin-muted">Saving records your update. Automatic reminder emails are not enabled.</p>
  <button className="admin-button admin-button-primary" disabled={busy}>{busy?'Saving…':'Save follow-up'}</button>
 </form>;
}
