import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import type {ReactNode} from 'react';
import '@/styles/inner-pages.css';

export default function InnerPageHero({eyebrow,title,intro,aside,children,breadcrumb}:{eyebrow?:string;title:ReactNode;intro?:ReactNode;aside?:ReactNode;children?:ReactNode;breadcrumb?:{label:string;href:string}}) {
  return <header className={`inner-hero${aside?'':' inner-hero-wide'}`}>
    <div className="inner-hero-copy">
      {(eyebrow||breadcrumb)&&<nav className="inner-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span>{breadcrumb?<><Link href={breadcrumb.href}>{breadcrumb.label}</Link><span aria-hidden="true">/</span><span>Reading room</span></>:<span>{eyebrow}</span>}</nav>}
      {eyebrow&&<p className="inner-eyebrow"><span aria-hidden="true"/>{eyebrow}</p>}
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
