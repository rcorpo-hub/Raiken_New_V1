import {createClient} from '@supabase/supabase-js';
import {readFileSync,writeFileSync} from 'node:fs';
import {provisionOwner} from './lib/provision-owner.mjs';
const create=process.argv.includes('--create-from-env');
const email=(create?process.env.OWNER_BOOTSTRAP_EMAIL:process.argv.find(value=>value.startsWith('--email='))?.slice(8))?.trim().toLowerCase();
if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Provide the exact owner email privately in OWNER_BOOTSTRAP_EMAIL, or use --email for an existing confirmed account.');
const password=process.env.OWNER_BOOTSTRAP_PASSWORD||'';
if(create&&(password.length<14||password.length>128||/[\r\n]/.test(password)))throw new Error('Use a private OWNER_BOOTSTRAP_PASSWORD of 14–128 characters.');
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY;
if(!url||!key)throw new Error('Configure the project environment first.');
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const result=await provisionOwner(db,{email,password,create});
if(create){
 const path=new URL('../.env',import.meta.url);let source=readFileSync(path,'utf8');
 for(const name of ['OWNER_BOOTSTRAP_EMAIL','OWNER_BOOTSTRAP_PASSWORD'])source=source.replace(new RegExp('^[ \\t]*'+name+'[ \\t]*=.*(?:\\r?\\n|$)','gm'),'');
 writeFileSync(path,source);
}
console.log('Owner access provisioned without sending email. '+(result.created?'The private password you supplied was set.':'The existing account password was unchanged.')+' Temporary login inputs removed if used. Sign in and enroll an authenticator to open private records.');
