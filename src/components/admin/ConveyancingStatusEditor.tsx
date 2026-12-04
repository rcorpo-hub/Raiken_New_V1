'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';

const statuses=[['unverified','Not checked / pending'],['verified','Verified'],['failed','Unsuccessful'],['needs_review','Needs review']] as const;
export default function ConveyancingStatusEditor({id,revision,people,aml,risk}:{id:string;revision:number;people:{partyId:string;name:string;status:string}[];aml:string;risk:string}){
 const router=useRouter();
 const [values,setValues]=useState(people),[amlStatus,setAml]=useState(aml),[riskRating,setRisk]=useState(risk),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function save(event:React.FormEvent){event.preventDefault();setBusy(true);setError('');setMessage('');try{
  const response=await fetch('/api/admin/conveyancing/status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,revision,people:values.map(({partyId,status})=>({partyId,status})),aml:amlStatus,risk:riskRating,note})});
  const result=await response.json();if(!response.ok)throw new Error(result.error||'The status could not be saved.');
  setMessage('Status saved.');setNote('');router.refresh();
 }catch(error){setError(error instanceof Error?error.message:'Please try again.');}finally{setBusy(false);}}
 return <form className="admin-panel admin-editor" onSubmit={save}><h2>Record verification status</h2>
  <p className="admin-muted">Check the matter in your LiveSign account, then record the result here. Saving updates our dashboard only.</p>
  {error&&<p role="alert" className="admin-alert admin-alert-error">{error}</p>}{message&&<p role="status" className="admin-alert admin-alert-success">{message}</p>}
  {values.map((person,index)=><label className="admin-field" key={person.partyId}>{person.name||`Person ${index+1}`}<select disabled={busy} value={person.status} onChange={event=>setValues(current=>current.map(p=>p.partyId===person.partyId?{...p,status:event.target.value}:p))}>{statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>)}
  <label className="admin-field">AML status<select disabled={busy} value={amlStatus} onChange={event=>setAml(event.target.value)}>{[['','Not recorded'],['pending','Pending'],['in_progress','In progress'],['needs_review','Needs review'],['proceeding','Proceeding'],['not_proceeding','Not proceeding']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
  <label className="admin-field">AML risk rating<select disabled={busy} value={riskRating} onChange={event=>setRisk(event.target.value)}><option value="">Not recorded</option>{['Low','Medium','High'].map(value=><option key={value}>{value}</option>)}</select></label>
  <label className="admin-field">Update note<textarea disabled={busy} required rows={3} maxLength={2000} value={note} onChange={event=>setNote(event.target.value)} placeholder="What did you check in LiveSign?"/></label>
  <button className="admin-button admin-button-primary" disabled={busy}>{busy?'Saving…':'Save verification status'}</button>
 </form>;
}
