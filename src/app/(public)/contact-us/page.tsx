import {getSiteContent,getPublicOffices} from '@/lib/workspace/public-content';
import InnerPageHero from '@/components/public/InnerPageHero';
import ContactChooser from '@/components/public/ContactChooser';
import EditorialImage from '@/components/public/EditorialImage';
import {ArrowDown,ArrowUpRight,Phone,MapPin,Mail} from 'lucide-react';

export const metadata={title:'Contact us | Raikan Corporation'};
export default async function ContactUsPage() {
  const [content,offices]=await Promise.all([getSiteContent('contact'),getPublicOffices()]);
  return <div className="new-page creative-inner contact-page">
    <InnerPageHero eyebrow="04 / LET’S TALK" title={<>{content.title}<br/>{' '}<em>Starts here.</em></>} intro={content.intro} aside={<div className="contact-photo-card"><EditorialImage subject="contact" className="contact-photo" sizes="(max-width:800px) 94vw, (max-width:1600px) 32vw, 520px" preload/><div className="contact-call-card"><p className="inner-eyebrow">PREFER A CONVERSATION?</p>{offices.map(office=><a key={office.id} href={`tel:${office.tel}`}><Phone size={20} aria-hidden="true"/>{office.phone}<ArrowUpRight size={18} aria-hidden="true"/></a>)}<span>Call our team about tax, business or property.</span></div></div>}><a href="#contact-options" className="inner-action-link">Find your next step<span className="inner-arrow"><ArrowDown size={20} aria-hidden="true"/></span></a></InnerPageHero>
    <div id="contact-options"><ContactChooser email={content.email} enquiryTitle={content.enquiryTitle} enquiryText={content.enquiryText}/></div>
    <section className="contact-offices" aria-labelledby="office-heading"><div className="inner-section-heading"><div><p className="inner-eyebrow">COME SAY HELLO</p><h2 id="office-heading">Two cities.<br/>{' '}<em>One helpful team.</em></h2></div><p>Find our Adelaide and Brisbane offices.<br/>{' '}Contact the team to arrange your visit.</p></div><div className="contact-office-grid">{offices.map((office,index)=><article className="contact-office-card" id={office.id} key={office.id}><div className="office-card-top"><span className="inner-eyebrow">OFFICE {String(index+1).padStart(2,'0')}</span><MapPin size={24} aria-hidden="true"/></div><h3>{office.city}</h3><address>{office.address}</address><a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(office.address)} target="_blank" rel="noopener noreferrer" className="inner-action-link">Get directions<ArrowUpRight size={20} aria-hidden="true"/><span className="sr-only"> (opens in Google Maps in a new tab)</span></a></article>)}</div><div className="contact-direct-email"><Mail size={21} aria-hidden="true"/><p>A question in writing?</p><a href={`mailto:${content.email}`}>{content.email}<ArrowUpRight size={18} aria-hidden="true"/></a></div></section>
  </div>;
}
