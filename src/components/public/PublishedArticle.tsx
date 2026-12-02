import ReadingArticle from './ReadingArticle';
import {articleCategories,articleCategory,editionLabel} from '@/lib/workspace/articles';
import {readingBlocks} from '@/lib/workspace/reading';
import {newsImageSubject} from './EditorialImage';
export default function PublishedArticle({document,blog=false,path}:{document:Record<string,string>;blog?:boolean;path?:string}){return <ReadingArticle title={document.title} summary={document.summary} category={blog?articleCategories[articleCategory(document.category||'general')]:'RAIKAN CORPORATION'} edition={blog&&document.edition?editionLabel(document.edition):undefined} bodyText={document.body} blog={blog} imageSubject={blog?newsImageSubject(document.category||'general',path):undefined}>{readingBlocks(document.body).map(block=>block.heading?<h2 key={block.id}>{block.text}</h2>:<p key={block.id}>{block.text}</p>)}</ReadingArticle>;}
