// Pure environment rewrite. Called only after schema/key verification succeeds.
export function ownerEnvironment(source,{url,browserKey,serverKey,databaseUrl}){
 let result=source;
 const set=(name,value)=>{
  if(typeof value!=='string'||!value||/[\r\n]/.test(value))throw new Error('Invalid owner environment value.');
  const line=name+'='+JSON.stringify(value);
  const pattern=new RegExp('^[ \\t]*'+name+'[ \\t]*=.*$','gm');
  // Remove every previous assignment so an old duplicate cannot override it.
  result=result.replace(pattern,'');
  result+='\n'+line+'\n';
 };
 set('NEXT_PUBLIC_SUPABASE_URL',url);
 set('NEXT_PUBLIC_SUPABASE_ANON_KEY',browserKey);
 set('SUPABASE_SECRET_KEY',serverKey);
 set('SUPABASE_DB_URL',databaseUrl);
 set('MAIL_TRANSPORT','capture');
 set('CONVEYANCING_EMAIL_ENABLED','false');
 set('LIVESIGN_MODE','disabled');
 for(const name of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','LOCAL_WORKSPACE_TEST','SHARED_SUPABASE_DB_URL','SHARED_SUPABASE_PUBLISHABLE_KEY','QUOTE_PROJECT_PATH']){
  result=result.replace(new RegExp('^[ \\t]*'+name+'[ \\t]*=.*(?:\\r?\\n|$)','gm'),'');
 }
 return result.replace(/\n{3,}/g,'\n\n').trimEnd()+'\n';
}
