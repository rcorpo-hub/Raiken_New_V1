import Link from 'next/link';
import {notFound} from 'next/navigation';
import {z} from 'zod';
import {requireAdminPage} from '@/lib/workspace/access';
import {getLead,leadService} from '@/lib/workspace/leads';
import {formatDate,readable} from '@/lib/workspace/config';
import LeadFollowUp from '@/components/admin/LeadFollowUp';

export default async function LeadPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!z.uuid().safeParse(id).success)notFound();
 const session=await requireAdminPage('leads.read');
 const {lead,activity}=await getLead(id);if(!lead)notFound();
 // Profiles are RLS-scoped. The mutation independently checks assignee eligibility.
 const {data:staff,error}=session.access.permissions.includes('leads.manage')?await session.db.rpc('admin_quote_assignees'):{data:[],error:null};
 if(error)throw new Error('Follow-up team unavailable.');
 return <>
  <div className="admin-page-heading"><div><Link href="/admin/leads" className="admin-back-link">← Back to leads</Link><h1>{lead.reference}</h1><p>{leadService(lead.service,lead.choice)} · {readable(lead.stage)}</p></div></div>
  <div className="admin-record-layout"><div>
   <section className="admin-panel admin-editor"><h2>{lead.contact.name||'Customer enquiry'}</h2><dl className="admin-definition-list">
    <div><dt>Email</dt><dd>{lead.contact.email||'—'}</dd></div><div><dt>Phone</dt><dd>{lead.contact.phone||'—'}</dd></div>
    <div><dt>Enquiry received</dt><dd>{formatDate(lead.created_at)}</dd></div><div><dt>Source</dt><dd>{String(lead.attribution.utm_source||'Quote website')}</dd></div><div><dt>Campaign</dt><dd>{String(lead.attribution.utm_campaign||'—')}</dd></div>
    <div><dt>Conversion</dt><dd>{lead.converted_at?`${formatDate(lead.converted_at)} · ${lead.conversion_method==='intake'?'Linked intake received':'Manually confirmed by staff'}`:'Not converted'}</dd></div>
   </dl>{lead.converted_submission_id&&session.access.permissions.includes('submissions.read')&&<Link href={`/admin/submissions/${lead.converted_submission_id}`} className="admin-text-link">View received intake →</Link>}</section>
   <section className="admin-panel admin-editor"><h2>Follow-up history</h2>{activity.length?<ul className="admin-timeline">{activity.map(event=><li key={event.id}><strong>{readable(event.kind)}{event.stage_to?` · ${readable(event.stage_to)}`:''}</strong><time>{formatDate(event.created_at)} · {event.actor_name||'Website'}</time>{event.note&&<p>{event.note}</p>}</li>)}</ul>:<p className="admin-muted">No follow-up recorded yet.</p>}</section>
  </div>{session.access.permissions.includes('leads.manage')&&<LeadFollowUp key={`${id}:${lead.revision}`} lead={lead} staff={staff||[]}/>}</div>
 </>;
}
