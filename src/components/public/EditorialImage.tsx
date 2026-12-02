import Image from 'next/image';

const subjects = {
  conversation: {src: '/images/editorial/conversation.webp', alt: 'Illustrative consultation scene: two people talking through paperwork at a sunlit desk.'},
  taxation: {src: '/images/editorial/taxation.webp', alt: 'Calculator, notebook and paperwork arranged on a light oak desk.'},
  conveyancing: {src: '/images/editorial/conveyancing.webp', alt: 'Illustrative Australian home entrance framed by a native garden.'},
  contact: {src: '/images/editorial/contact.webp', alt: 'Ivory telephone beside native flowers in a sunlit, illustrative interior.'},
  newsAdvice: {src: '/images/editorial/news-advice.webp', alt: 'Reading glasses and a fountain pen resting on a document folder.'},
  newsProperty: {src: '/images/editorial/news-property.webp', alt: 'House keys on a porch ledge with an entrance softly blurred behind.'},
  newsBusiness: {src: '/images/editorial/news-business.webp', alt: 'Illustrative small-business scene: hands wrapping a parcel at a shop counter.'},
} as const;

export type EditorialSubject = keyof typeof subjects;

export function newsImageSubject(category: string, path?: string): EditorialSubject {
  if (path === '/blog/conveyancers') return 'newsAdvice';
  if (category === 'taxation') return 'newsBusiness';
  if (category === 'conveyancing') return 'newsProperty';
  return 'newsAdvice';
}

export default function EditorialImage({subject, className = '', sizes, preload = false, loading = 'lazy'}: {
  subject: EditorialSubject;
  className?: string;
  sizes: string;
  preload?: boolean;
  loading?: 'eager' | 'lazy';
}) {
  const image = subjects[subject];
  return <div className={`editorial-image ${className}`}>
    <Image src={image.src} alt={image.alt} fill sizes={sizes} preload={preload} loading={preload ? undefined : loading}/>
  </div>;
}
