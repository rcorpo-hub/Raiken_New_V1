import {getPublishedDocument} from '@/lib/workspace/public-content';
import PublishedArticle from '@/components/public/PublishedArticle';
import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReadingArticle from '@/components/public/ReadingArticle';
import {newsImageSubject} from '@/components/public/EditorialImage';

interface PostData {
  title: string;
  date: string;
  contentHtml: string;
}

const POSTS: Record<string, PostData> = {
  'to-do-when-selling-property-adelaide-conveyancing': {
    title: 'To Do When Selling Property Adelaide Conveyancing',
    date: 'March 27, 2021',
    contentHtml: `
      <h2><strong>Things to do when you are selling</strong></h2>
      <ul class="list-disc pl-5 space-y-4 my-6">
        <li>
          <strong>Contract:</strong><br />
          Read the contract carefully before you sign and make sure you are happy with the conditions of the contract, settlement date, purchase price, etc. Once you sign the contract, it becomes legally binding according to the written terms agreed.
        </li>
        <li>
          <strong>Form 1:</strong><br />
          Provide Form 1 to the purchaser, as the purchaser's right to cool-off starts from the day you serve the Form 1 to them. It is a legal requirement in South Australia to provide Form 1 to the purchaser. The purchaser has two business days to cool off from the contract after Form 1 is served. Cooling off rights do not apply when purchasing at auction or if the purchaser agrees to waive their rights in writing using a prescribed certificate from a legal practitioner.
        </li>
        <li>
          <strong>Discharge Authority Form:</strong><br />
          You need to inform your mortgage bank about the sale of the property for them to prepare for electronic settlement. You can speak to the bank directly and apply using a discharge authority application form, or ask Raikan Corporation to assist you with this preparation.
        </li>
        <li>
          <strong>Verification of Identity (VOI):</strong><br />
          We must verify your identity personally before the settlement of property and finalize the execution of transfer documents. If you are unable to visit our Adelaide or Brisbane offices, VOI can be executed at an authorized Australia Post location.
        </li>
      </ul>
    `,
  },
  'conveyancers': {
    title: 'Conveyancers: Roles, Legal Settlement & Protection',
    date: 'March 29, 2021',
    contentHtml: `
      <p class="text-base leading-relaxed mb-6">
        Conveyancing is the legal process of transferring the ownership of real estate property from one person to another. A conveyancer is a licensed and qualified professional who can:
      </p>
      <ul class="list-disc pl-5 space-y-2 mb-8">
        <li>Provide legal advice and information about the sale or purchase of property</li>
        <li>Prepare binding legal documentation for property transactions</li>
        <li>Represent either the vendor or the buyer during the electronic PEXA settlement process.</li>
      </ul>

      <h2 class="text-2xl font-bold text-gray-900 mb-4">What a Conveyancer Does</h2>
      <p class="mb-4">An Australian licensed conveyancer will:</p>
      <ul class="list-disc pl-5 space-y-2 mb-8">
        <li>Prepare and clarify legal contracts, including Contract of Sale and Memorandum of Transfer.</li>
        <li>Conduct comprehensive title searches checking for easements, encumbrances, and zoning covenants.</li>
        <li>Represent you in coordinating settlement terms with the other party's legal representative.</li>
        <li>Place and securely hold deposit money in a statutory trust account.</li>
        <li>Calculate accurate financial adjustments for municipal council rates, emergency service levies, and water charges.</li>
        <li>Liaise directly with your financial lending institution regarding loan payouts or mortgage drawdowns.</li>
        <li>Lodge all final transfer and stamp duty certifications with Land Services SA, Titles Queensland, or Landgate WA.</li>
      </ul>
    `,
  },
};

export async function generateMetadata({params}:{params:Promise<{slug:string}>}) {const {slug}=await params;const managed=await getPublishedDocument('/blog/'+slug);const title=managed?.blocks.title||POSTS[slug]?.title;return title?{title:title+' | Raikan Corporation'}:{};}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const managed=await getPublishedDocument('/blog/'+slug);
  if(managed&&(!POSTS[slug]||managed.revision>1))return <PublishedArticle path={'/blog/'+slug} document={{...managed.blocks,category:managed.blocks.category||(POSTS[slug]?'conveyancing':'general'),edition:managed.blocks.edition||(POSTS[slug]?new Date(POSTS[slug].date).toISOString().slice(0,7):'')}} blog/>;
  const post = POSTS[slug];

  if (!post) {
    notFound();
  }

  return <ReadingArticle title={post.title} category="Conveyancing" edition={post.date} bodyText={post.contentHtml} imageSubject={newsImageSubject('conveyancing','/blog/'+slug)} blog>
    <div dangerouslySetInnerHTML={{__html:post.contentHtml}}/>
    <aside className="article-form-note"><h2>Ready to get started?</h2><p>Tell our team about your property matter through the combined conveyancing form.</p><Link href="/nc" className="button button-primary">Start conveyancing intake</Link></aside>
  </ReadingArticle>;
}
