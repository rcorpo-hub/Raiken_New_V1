import {getSiteContent} from '@/lib/workspace/public-content';
import InnerPageHero,{InnerNextStep} from '@/components/public/InnerPageHero';
import TeamDirectory from '@/components/public/TeamDirectory';
import EditorialImage from '@/components/public/EditorialImage';
import Link from 'next/link';
import {ArrowDown,ArrowUpRight,Phone,MessageCircle} from 'lucide-react';
import styles from '@/styles/people-page.module.css';

export const metadata={title:'Our people | Raikan Corporation'};
export default async function TeamPage() {
  const content=await getSiteContent('team');
  const members=content.members.split('\n').map(line=>{const [name,role]=line.split('|');return {name:name.trim(),role:role?.trim()||''};}).filter(member=>member.name);
  return <div className={`new-page creative-inner people-page ${styles.page}`}>
    <InnerPageHero eyebrow="01 / OUR PEOPLE" title={<>{content.headline1}<br/>{' '}<em>{content.headline2}</em></>} intro={content.intro} aside={<figure className="people-photo-note"><EditorialImage subject="conversation" className="people-photo" sizes="(max-width:800px) 94vw, (max-width:1600px) 32vw, 520px" preload/><figcaption><span className="inner-eyebrow">PEOPLE, FIRST</span>Good advice starts<br/>{' '}with a conversation.</figcaption></figure>}><a href="#meet-the-team" className="inner-action-link">Meet your team<span className="inner-arrow"><ArrowDown size={20} aria-hidden="true"/></span></a></InnerPageHero>
    <section className="people-lead" aria-labelledby="lead-name"><div className="people-lead-identity"><span className="lead-monogram" aria-hidden="true">{content.leadName.split(/\s+/).map(word=>word[0]).slice(0,2).join('')}</span><div><p className="inner-eyebrow">YOUR FIRST CONVERSATION</p><h2 id="lead-name">{content.leadName}</h2><p>{content.leadBio}</p><div className="people-lead-actions"><a href={`tel:${content.leadPhone.replace(/[^+\d]/g,'')}`} className="inner-phone"><Phone size={19} aria-hidden="true"/>{content.leadPhone}</a><Link href="/contact-us" className="inner-action-link">Say hello<ArrowUpRight size={20} aria-hidden="true"/></Link></div></div></div><aside className="people-lead-note"><MessageCircle size={27} aria-hidden="true"/><h3>Good advice starts<br/>{' '}with listening.</h3><p>Tell us where you are now and what you need help with. We’ll work out the next step together.</p></aside></section>
    <TeamDirectory members={members}/>
    <InnerNextStep title="Not sure who to speak to?">Start with your question. We’ll help you find the right person.</InnerNextStep>
  </div>;
}
