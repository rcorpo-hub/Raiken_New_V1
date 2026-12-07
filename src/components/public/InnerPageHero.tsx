import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import type {ReactNode} from 'react';
import '@/styles/inner-pages.css';

export default function InnerPageHero({title,intro,aside,children}:{title:ReactNode;intro?:ReactNode;aside?:ReactNode;children?:ReactNode}) {
  return <header className={`inner-hero${aside?'':' inner-hero-wide'}`}>
    <div className="inner-hero-copy">
      <h1>{title}</h1>
      {intro&&<p className="inner-lead">{intro}</p>}
      {children}
    </div>
    {aside&&<div className="inner-hero-aside">{aside}</div>}
  </header>;
}

export function InnerNextStep({title,children,href='/contact-us',label='Start a conversation'}:{title:string;children:ReactNode;href?:string;label?:string}) {
  return <section className="inner-next-step"><div><p className="inner-eyebrow">A LITTLE HELP GOES A LONG WAY</p><h2>{title}</h2><p>{children}</p></div><Link href={href} className="inner-action-link">{label}<span className="inner-arrow"><ArrowUpRight size={22} aria-hidden="true"/></span></Link></section>;
}
