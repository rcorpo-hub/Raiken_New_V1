import Link from 'next/link';
import {notFound} from 'next/navigation';
import {ArrowUpRight,BookOpen,ExternalLink} from 'lucide-react';
import InnerPageHero from '@/components/public/InnerPageHero';
import {getSiteContent} from '@/lib/workspace/public-content';
import {readingBlocks,readingMinutes} from '@/lib/workspace/reading';
import EditorialImage from '@/components/public/EditorialImage';
import styles from '@/styles/inner-spacing.module.css';

const resources={
  taxation:[{title:'ATO: records you need to keep',url:'https://www.ato.gov.au/individuals-and-families/income-deductions-offsets-and-records/records-you-need-to-keep'}],
  conveyancing:[{title:'SA Government: buying a home',url:'https://www.sa.gov.au/topics/housing/buying-building-selling/building-or-buying-home/buying-a-home'},{title:'SA Government: engaging property professionals',url:'https://www.sa.gov.au/topics/housing/buying-building-selling/selling-a-property/engaging-professionals'}],
};
export async function generateMetadata({params}:{params:Promise<{topic:string}>}) {
  const {topic}=await params;
  if(topic!=='taxation'&&topic!=='conveyancing')return {};
  const content=await getSiteContent(topic);
  return {title:content.title+' | Raikan Corporation',description:content.intro};
}
export default async function InformationGuide({params}:{params:Promise<{topic:string}>}) {
  const {topic}=await params;
  if(topic!=='taxation'&&topic!=='conveyancing')notFound();
  const content=await getSiteContent(topic),blocks=readingBlocks(content.body),headings=blocks.filter(block=>block.heading);
  const sections:{id:string;heading?:string;paragraphs:typeof blocks}[]=[];
  for(const block of blocks){
    if(block.heading)sections.push({id:block.id,heading:block.text,paragraphs:[]});
    else {
      if(!sections.length)sections.push({id:block.id,paragraphs:[]});
      sections[sections.length-1].paragraphs.push(block);
    }
  }
  return <article className={`new-page creative-inner ${styles.guide}`} id="reading-top">
    <InnerPageHero
      eyebrow={`${topic.toUpperCase()} / EVERYDAY INFORMATION`}
      title={content.title}
      intro={content.intro}
      breadcrumb={{label:'Information',href:'/information'}}
      aside={<EditorialImage subject={topic} className={styles.guideCover} loading="eager" sizes="(max-width:800px) 94vw, (max-width:1440px) 42vw, 560px"/>}
    >
      <div className="reading-meta"><BookOpen size={17} aria-hidden="true"/>{readingMinutes(content.body)} min read<span aria-hidden="true">·</span>A starting point for your conversation</div>
    </InnerPageHero>
    {headings.length>0&&<div className={styles.guideContents}>
      <p>In this guide</p>
      <nav aria-label="In this guide">{headings.map((heading,index)=><a href={'#'+heading.id} key={heading.id}><span>{String(index+1).padStart(2,'0')}</span>{heading.text}</a>)}</nav>
    </div>}
    <div className={styles.guideSections}>
      {sections.map(section=><section className={styles.guideSection} key={section.id}>
        {section.heading&&<h2 id={section.id}>{section.heading}</h2>}
        {section.paragraphs.map(block=><p key={block.id}>{block.text}</p>)}
      </section>)}
    </div>
    <div className={styles.guideFooter}>
      <section className="reading-resources"><p className="inner-eyebrow">FROM THE SOURCE</p><h2>Official resources.</h2>{resources[topic].map(resource=><a href={resource.url} key={resource.url} target="_blank" rel="noopener noreferrer">{resource.title}<ExternalLink size={17} aria-hidden="true"/><span className="sr-only"> (opens in a new tab)</span></a>)}</section>
      <section className="reading-next"><h2>Ready for the next step?</h2><div>
        <Link href={'/forms?service='+(topic==='taxation'?'personal-tax':'conveyancing')} className="inner-action-link">Find a client form<ArrowUpRight size={19} aria-hidden="true"/></Link>
        <Link href={'/blog?category='+topic} className="inner-action-link">Read {topic} news<ArrowUpRight size={19} aria-hidden="true"/></Link>
        <Link href="/contact-us" className="inner-action-link">Speak with the team<ArrowUpRight size={19} aria-hidden="true"/></Link>
      </div></section>
    </div>
  </article>;
}
