import Link from 'next/link';
import {requireAdminPage} from '@/lib/workspace/access';
import {listLeads,leadStages,leadService} from '@/lib/workspace/leads';
import {formatDate,readable} from '@/lib/workspace/config';

export default async function LeadsPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 await requireAdminPage('leads.read');
 const filters=await searchParams;
 const result=await listLeads({stage:filters.stage,service:filters.service,search:filters.q,page:Number(filters.page)||1,due:filters.due==='1'});
 const total=result.summary;
 const rate=total.generated?`${Math.round(total.converted/total.generated*100)}%`:'—';
 function pageLink(page:number){const query=new URLSearchParams();for(const key of ['stage','service','q','due'])if(filters[key])query.set(key,filters[key]!);query.set('page',String(page));return '/admin/leads?'+query;}
 return <>
  <div className="admin-page-heading"><div><p className="admin-eyebrow">FROM ENQUIRY TO CLIENT</p><h1>Leads & follow-up</h1><p>Quote enquiries, completed intakes and your team’s next steps.</p></div></div>
  <div className="admin-metrics">{[['Enquiries',total.generated],['Converted',total.converted],['Conversion rate',rate],['Follow-ups due',total.due]].map(([label,value])=><div className="admin-metric" key={label}><span className="admin-metric-label">{label}</span><strong>{value}</strong></div>)}</div>
  <p className="admin-small admin-muted">Totals cover all enquiries created after tracking is enabled; filters apply to the list below. Converted = a received linked intake or a staff-confirmed transfer/other service. {total.manual} manually converted. {total.started} enquiries have opened an intake.</p>
  <section className="admin-panel">
   <form className="admin-lead-filters" action="/admin/leads">
    <label className="admin-field">Reference<input name="q" defaultValue={filters.q||''} placeholder="Search quote reference" maxLength={80}/></label>
    <label className="admin-field">Stage<select name="stage" defaultValue={filters.stage||''}><option value="">All stages</option>{leadStages.map(stage=><option key={stage} value={stage}>{readable(stage)}</option>)}</select></label>
    <label className="admin-field">Service<select name="service" defaultValue={filters.service||''}><option value="">All services</option>{[['buy','Buying'],['sell','Selling'],['buy-sell','Buying & selling'],['transfer','Family / property transfer'],['other','Other conveyancing']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <label className="admin-lead-check"><input type="checkbox" name="due" value="1" defaultChecked={filters.due==='1'}/>Follow-ups due</label>
    <button className="admin-button" type="submit">Filter</button><Link href="/admin/leads" className="admin-text-link">Clear</Link>
   </form>
   <div className="admin-table-scroll"><table><caption className="sr-only">{result.count} matching quote enquiries</caption><thead><tr><th>Enquiry / customer</th><th>Service</th><th>Source</th><th>Stage</th><th>Next follow-up</th><th>Received</th></tr></thead><tbody>{result.rows.map(lead=><tr key={lead.id}>
    <td><Link href={`/admin/leads/${lead.id}`} className="admin-record-link"><strong>{lead.reference}</strong><small>{lead.contact.name||'Customer enquiry'}</small></Link></td>
    <td>{leadService(lead.service,lead.choice)}</td><td>{String(lead.attribution.utm_source||'Quote website')}<small className="admin-lead-source">{String(lead.attribution.utm_campaign||'')}</small></td><td>{readable(lead.stage)}{lead.conversion_method&&<small className="admin-lead-source">{lead.conversion_method==='intake'?'Intake received':'Staff confirmed'}</small>}</td>
    <td>{lead.next_followup_at?formatDate(lead.next_followup_at):'—'}{lead.followup_paused&&<small className="admin-lead-source">Paused / closed</small>}</td><td>{formatDate(lead.created_at)}</td>
   </tr>)}</tbody></table></div>
   {!result.rows.length&&<div className="admin-empty"><h2>No matching enquiries yet.</h2><p>New quote enquiries will appear here once shared tracking is enabled.</p></div>}
   <nav className="admin-lead-pagination" aria-label="Enquiry pages"><span>{result.count} enquiries · Page {result.page}</span>{result.page>1&&<Link href={pageLink(result.page-1)}>Previous</Link>}{result.page*25<result.count&&<Link href={pageLink(result.page+1)}>Next</Link>}</nav>
  </section>
 </>;
}
