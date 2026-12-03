import { getSiteContent } from '@/lib/workspace/public-content';
import Image from 'next/image';
import ServiceFolders from '@/components/public/ServiceFolders';
import HomeImageStory from '@/components/public/HomeImageStory';
import '@/styles/home-refinements.css';

export default async function HomePage() {
  const content = await getSiteContent('home');
  const headlineWords=content.headline2.split(' ');
  const markedWord=headlineWords.pop();
  return (
    <>
    <div className="paper-home home-split new-page">
      <section className="paper-hero">
        <Image src="/images/redesign/desk-edge.png" className="hero-desk" alt="" width={400} height={666} priority />
        <div className="hero-content">
          <h1>
            {content.headline1}<br />{headlineWords.join(' ')}{' '}<span className="marked-word">{markedWord}<Image src="/images/redesign/underline-blue.svg" alt="" width={690} height={33} className="brush-underline" priority /></span>
          </h1>
          <p>{content.intro}</p>
        </div>
        <Image src="/images/redesign/start-here.png" alt="" className="hero-note" width={150} height={260} />
      </section>
      <ServiceFolders copy={content} />
      <section id="contact" className="next-step" aria-labelledby="home-next-step-title">
        <div>
          <h2 id="home-next-step-title">{content.nextTitle}</h2>
          <p>{content.nextText}</p>
        </div>
      </section>
      <Image src="/images/redesign/pen-cup-v2.png" className="home-pen" alt="" width={512} height={768} sizes="140px" />
    </div>
    <HomeImageStory/>
    </>
  );
}
