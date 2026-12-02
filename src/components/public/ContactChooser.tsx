import Link from 'next/link';
import {ArrowUpRight,Mail,CalendarDays,Files} from 'lucide-react';
import styles from '@/styles/composition-trial.module.css';

export default function ContactChooser({email,enquiryTitle,enquiryText}:{email:string;enquiryTitle:string;enquiryText:string}) {
  return <section className={styles.paths} aria-labelledby="contact-choice-title">
    <header className={styles.pathsHeading}>
      <p className={styles.eyebrow}>LET’S MAKE THIS SIMPLE</p>
      <h2 id="contact-choice-title" className={styles.sectionTitle}>What brings <em>you here?</em></h2>
      <p className={styles.introduction}>Choose a starting point. We’ll help with the rest.</p>
    </header>
    <div className={styles.pathGrid}>
      <article className={styles.pathCard} aria-labelledby="contact-question-title">
        <Mail size={27} className={styles.pathIcon} aria-hidden="true"/>
        <h3 id="contact-question-title">{enquiryTitle}</h3>
        <div className={styles.pathDescription}><p>{enquiryText}</p><span className={styles.emailDetail}>{email}</span></div>
        <a href={`mailto:${email}`} className={styles.pathAction}>Email our team<ArrowUpRight size={20} aria-hidden="true"/></a>
      </article>
      <article className={styles.pathCard} aria-labelledby="contact-appointment-title">
        <CalendarDays size={27} className={styles.pathIcon} aria-hidden="true"/>
        <h3 id="contact-appointment-title">Book a time.</h3>
        <div className={styles.pathDescription}><p>Tell us your preferred time and what you’d like to discuss. Our team will confirm the arrangements with you.</p></div>
        <Link href="/appointment-booking-form" className={styles.pathAction}>Request an appointment<ArrowUpRight size={20} aria-hidden="true"/></Link>
      </article>
      <article className={styles.pathCard} aria-labelledby="contact-forms-title">
        <Files size={27} className={styles.pathIcon} aria-hidden="true"/>
        <h3 id="contact-forms-title">Find a form.</h3>
        <div className={styles.pathDescription}><p>Browse Personal tax, Business accounting and Conveyancing forms to get started.</p></div>
        <Link href="/forms" className={styles.pathAction}>Browse client forms<ArrowUpRight size={20} aria-hidden="true"/></Link>
      </article>
    </div>
  </section>;
}
