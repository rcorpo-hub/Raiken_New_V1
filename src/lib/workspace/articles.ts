import {z} from 'zod';

export const articleCategories = {taxation:'Taxation', conveyancing:'Conveyancing', general:'General'} as const;
export type ArticleCategory = keyof typeof articleCategories;
export const editionPattern = /^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/;
export const articleSchema = z.object({
  title:z.string().trim().min(1).max(160), summary:z.string().max(1500), body:z.string().trim().min(1).max(24000),
  category:z.enum(['taxation','conveyancing','general']).default('general'),
  edition:z.union([z.literal(''),z.string().regex(editionPattern,'Choose a valid month and year.')]).default(''),
});
export function articleCategory(value:string):ArticleCategory {return Object.prototype.hasOwnProperty.call(articleCategories,value) ? value as ArticleCategory : 'general';}
export function editionLabel(value:string) {
  if(!editionPattern.test(value))return '';
  return new Intl.DateTimeFormat('en-AU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value+'-01T00:00:00Z'));
}
