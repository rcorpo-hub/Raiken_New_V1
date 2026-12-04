export const leadStages=['new','contacted','in_progress','converted','not_converted'] as const;
export function leadService(service:string,choice:string){
 const labels:Record<string,string>={buy:'Buying',sell:'Selling','buy-sell':'Buying & selling',transfer:'Family / property transfer',other:'Other conveyancing'};
 return (labels[service]||service)+(service==='transfer'||service==='other'?` · ${choice.replaceAll('-',' ')}`:'');
}
