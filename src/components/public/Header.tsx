'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Menu, X, Phone } from 'lucide-react';

const navigation = [
  {href:'/', label:'Home'},
  {href:'/forms', label:'Forms'},
  {href:'/team', label:'Our people'},
  {href:'/information', label:'Information'},
  {href:'/blog', label:'News'},
];

export default function Header({offices}:{offices:{id:string;city:string;phone:string;tel:string}[]}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  function close() { setOpen(false); }
  function isCurrent(href:string) { return pathname===href||(href!=='/'&&pathname.startsWith(href+'/')); }
  return (
    <header className="site-header" onKeyDown={event => { if (event.key === 'Escape') { close(); event.currentTarget.querySelector<HTMLButtonElement>('.menu-toggle')?.focus(); } }}>
      <div className="header-inner">
        <Link href="/" className="wordmark" aria-label="Raikan Corporation home" onClick={close}><Image src="/images/logo.png" alt="Raikan Corporation" width={1871} height={840} sizes="(max-width: 640px) 128px, (min-width: 1100px) 12vw, 180px" priority /></Link>
        <nav aria-label="Main navigation" className="desktop-navigation">
          {navigation.map(item=><Link key={item.href} href={item.href} aria-current={isCurrent(item.href)?'page':undefined}>{item.label}</Link>)}
        </nav>
        <div className="header-contact-actions">
          <div className="header-phone-links" role="group" aria-label="Call us">{offices.map(office=><a key={office.id} href={`tel:${office.tel}`}><Phone size={14} aria-hidden="true" /><span>{office.phone}</span></a>)}</div>
          <div className="header-actions"><Link href="/contact-us" className="button button-primary" aria-current={pathname==='/contact-us'?'page':undefined}>Contact us <ArrowUpRight size={19} aria-hidden="true" /></Link></div>
        </div>
        <button className="menu-toggle" type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? 'Close navigation' : 'Open navigation'}>{open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
      </div>
      {open && <nav id="mobile-navigation" className="mobile-navigation" aria-label="Mobile navigation">{navigation.map(item=><Link key={item.href} href={item.href} onClick={close} aria-current={isCurrent(item.href)?'page':undefined}>{item.label}</Link>)}<a href="https://accounts.rcorpo.com/login" target="_blank" rel="noopener noreferrer">Accounting software <ArrowUpRight size={18} aria-hidden="true" /></a><Link href="/appointment" onClick={close}>Book a conversation</Link><Link href="/contact-us" onClick={close} className="button button-primary" aria-current={pathname==='/contact-us'?'page':undefined}>Contact us <ArrowUpRight size={20} aria-hidden="true" /></Link></nav>}
    </header>
  );
}
