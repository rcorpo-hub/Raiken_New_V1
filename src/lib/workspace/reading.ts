export function readingMinutes(text:string) {return Math.max(1,Math.ceil(text.replace(/<[^>]*>/g,' ').trim().split(/\s+/).filter(Boolean).length/200));}
export function articleExcerpt(text:string,max=180) {
  const value=text.replace(/\s+/g,' ').trim();if(value.length<=max)return value;
  const lastSpace=value.slice(0,max+1).lastIndexOf(' ');
  return value.slice(0,lastSpace>max/2?lastSpace:max).replace(/[,:;]$/,'')+'…';
}
export function readingBlocks(body:string) {
  return body.split(/\n\s*\n/).filter(Boolean).map((text,index)=>({text:text.startsWith('## ')?text.slice(3):text,heading:text.startsWith('## '),id:`section-${index+1}`}));
}
