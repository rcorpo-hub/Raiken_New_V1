import Image from 'next/image';
import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import '@/styles/home-image-story.css';

// A self-contained homepage image experiment: remove this component's render
// in the homepage to restore the previous layout without changing the hero.
export default function HomeImageStory() {
  return <section className="home-image-story new-page" id="our-approach" aria-labelledby="home-image-story-title">
    <div className="home-image-story-photo">
      <Image src="/images/editorial/home-studio.webp" alt="Illustrative sunlit workspace with an oak table and a leafy courtyard." fill sizes="(max-width:760px) 94vw, (max-width:1800px) 55vw, 950px"/>
      <span className="home-image-story-caption">A little space for what comes next.</span>
    </div>
    <div className="home-image-story-copy">
      <p className="home-image-story-eyebrow">THE PEOPLE BEHIND THE PAPERWORK</p>
      <h2 id="home-image-story-title">Clear advice.<br/>{' '}<em>More room for life.</em></h2>
      <p>From everyday tax to your next business or property move, start with a conversation. We’ll help you find a clear way forward.</p>
      <Link href="/team">Meet the people behind the advice<span><ArrowUpRight size={22} aria-hidden="true"/></span></Link>
    </div>
  </section>;
}
