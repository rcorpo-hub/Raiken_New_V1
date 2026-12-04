// Admin SDK dependency is supplied by the caller; importing this sends nothing.
export async function provisionOwner(db,{email,password,create=false}){
 let user=null;
 for(let page=1;page<=100;page++){
  const {data,error}=await db.auth.admin.listUsers({page,perPage:100});
  if(error)throw new Error('Could not read Auth accounts.');
  user=data.users.find(user=>user.email?.toLowerCase()===email);
  if(user||data.users.length<100)break;
 }
 const {data:owners,error:ownerError}=await db.from('user_roles').select('user_id').eq('role_id','owner');
 if(ownerError)throw new Error('Owner access configuration could not be checked.');
 if(owners.length&&(!user||owners.some(owner=>owner.user_id!==user.id)))throw new Error('An owner already exists. No account or access was changed.');
 let created=false;
 if(!user&&create){
  const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name:'Owner'}});
  if(error||!data.user)throw new Error('Owner account creation failed. Check the private input and Auth password policy.');
  user=data.user;created=true;
 }
 if(!user||!user.email_confirmed_at)throw new Error('Create and confirm this exact account in Supabase Auth first.');
 if(!owners.length){const {error}=await db.rpc('bootstrap_workspace_owner',{target:user.id});if(error)throw new Error('Owner permission provisioning failed. The account is retained for a safe retry.');}
 return {created};
}
