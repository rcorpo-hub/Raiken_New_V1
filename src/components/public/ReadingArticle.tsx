import Link from 'next/link';
import {ArrowUpRight,BookOpen} from 'lucide-react';
import type {ReactNode} from 'react';
import InnerPageHero from './InnerPageHero';
import {readingMinutes} from '@/lib/workspace/reading';
import EditorialImage, {newsImageSubject, type EditorialSubject} from './EditorialImage';
import styles from '@/styles/inner-spacing.module.css';

export default function ReadingArticle({title,summary,category='RAIKAN CORPORATION',edition,bodyText,blog=false,imageSubject,children}:{title:string;summary?:string;category?:string;edition?:string;bodyText:string;blog?:boolean;imageSubject?:EditorialSubject;children:ReactNode}) {
  const subject=imageSubject??newsImageSubject(category.toLowerCase());
  return <article className={`new-page creative-inner reading-page published-article ${styles.article}`}>
    <InnerPageHero
      eyebrow={category}
      title={title}
      intro={summary}
      breadcrumb={blog?{label:'News & updates',href:'/blog'}:undefined}
      aside={blog?<EditorialImage subject={subject} className={styles.guideCover} loading="eager" sizes="(max-width:800px) 94vw, (max-width:1280px) 42vw, 500px"/>:undefined}
    >
      <div className="reading-meta"><BookOpen size={17} aria-hidden="true"/>{readingMinutes(bodyText)} min read{edition&&<><span aria-hidden="true">·</span>{edition}</>}</div>
    </InnerPageHero>
    <div className="reading-layout">
      <div>
        <div className="reading-body">{children}</div>
        <section className="reading-next"><h2>A little more clarity.</h2><div><Link href="/information/taxation" className="inner-action-link">Taxation information<ArrowUpRight size={19} aria-hidden="true"/></Link><Link href="/information/conveyancing" className="inner-action-link">Conveyancing information<ArrowUpRight size={19} aria-hidden="true"/></Link></div></section>
      </div>
      <aside className="reading-sidebar">
        <div className="reading-help"><p className="inner-eyebrow">THE NEXT CHAPTER</p><h2>Make it<br/>{' '}personal.</h2><p>Have a question about what this means for you?</p><Link href="/contact-us" className="inner-action-link">Talk to our team<ArrowUpRight size={20} aria-hidden="true"/></Link></div>
        <Link href={blog?'/blog':'/information'} className="reading-back">{blog?'← All news & updates':'← Our information library'}</Link>
      </aside>
    </div>
  </article>;
}
