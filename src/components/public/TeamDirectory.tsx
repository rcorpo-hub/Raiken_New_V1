'use client';

import {useState} from 'react';
import {Search,X} from 'lucide-react';
import styles from '@/styles/composition-trial.module.css';

type Member={name:string;role:string};
export default function TeamDirectory({members}:{members:Member[]}) {
  const [query,setQuery]=useState('');
  const [role,setRole]=useState('');
  const roles=[...new Set(members.map(member=>member.role).filter(Boolean))];
  const matches=members.filter(member=>(!role||member.role===role)&&`${member.name} ${member.role}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <section className={styles.directory} id="meet-the-team" aria-labelledby="directory-title">
    <div className={styles.directoryHeading}>
      <div>
        <p className={styles.eyebrow}>THE PEOPLE BEHIND THE PAPERWORK</p>
        <h2 id="directory-title" className={styles.sectionTitle}>Good people. <em>On your side.</em></h2>
        <p className={styles.introduction}>Different skills. A shared approach. Clear, practical help from people you can talk to.</p>
      </div>
      <label className={styles.search}>
        <Search size={19} aria-hidden="true"/>
        <span className="sr-only">Find a team member</span>
        <input type="search" aria-label="Find a team member" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search a name or role…"/>
        {query&&<button type="button" onClick={()=>setQuery('')} aria-label="Clear team search"><X size={17} aria-hidden="true"/></button>}
      </label>
    </div>
    <div className={styles.directoryControls}>
      <div className="inner-filter-pills" role="group" aria-label="Team roles">{['',...roles].map(value=><button key={value} type="button" aria-pressed={role===value} onClick={()=>setRole(value)}>{value||'Everyone'}</button>)}</div>
      <p className={styles.resultCount} role="status">{matches.length} {matches.length===1?'person':'people'}</p>
    </div>
    {matches.length?<div className={`team-list ${styles.memberGrid}`}>
      {matches.map(member=><article className={styles.member} key={member.name}>
        <span className={styles.initials} aria-hidden="true">{member.name.split(/\s+/).map(word=>word[0]).slice(0,2).join('')}</span>
        <div className={styles.memberText}><h3 className={styles.memberName}>{member.name}</h3><p className={styles.memberRole}>{member.role}</p></div>
      </article>)}
    </div>:<div className="inner-empty"><h3>No matching team member.</h3><p>Try another name or clear the filters to see everyone.</p><button type="button" className="button button-paper" onClick={()=>{setQuery('');setRole('');}}>Show everyone</button></div>}
  </section>;
}
