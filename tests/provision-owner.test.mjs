import test from 'node:test';
import assert from 'node:assert/strict';
import {provisionOwner} from '../scripts/lib/provision-owner.mjs';
const email='owner@example.invalid';
const user={id:'synthetic-owner',email,email_confirmed_at:'2026-12-04'};
function fixture({users=[],owners=[],failGrant=false}={}){
 const calls=[];
 const db={auth:{admin:{listUsers:async()=>({data:{users},error:null}),createUser:async input=>{calls.push({kind:'create',input});return {data:{user},error:null};}}},
  from:()=>({select(){return this;},eq:async()=>({data:owners,error:null})}),
  rpc:async(name,args)=>{calls.push({kind:name,args});return {error:failGrant?{message:'fixture failure'}:null};}};
 return {db,calls};
}
test('first owner uses explicit private credentials and admin creation with no email send',async()=>{
 const {db,calls}=fixture();assert.deepEqual(await provisionOwner(db,{email,password:'private fixture password',create:true}),{created:true});
 assert.equal(calls[0].input.email_confirm,true);assert.equal(calls[0].input.email,email);assert.equal(calls[1].kind,'bootstrap_workspace_owner');
});
test('an existing owner cannot be replaced or bypassed by creating another account',async()=>{
 const {db,calls}=fixture({owners:[{user_id:'other-owner'}]});
 await assert.rejects(provisionOwner(db,{email,password:'fixture',create:true}),/owner already exists/);assert.equal(calls.length,0);
});
test('retrying the same confirmed owner does not reset password or duplicate the role',async()=>{
 const {db,calls}=fixture({users:[user],owners:[{user_id:user.id}]});assert.deepEqual(await provisionOwner(db,{email,password:'ignored fixture',create:true}),{created:false});assert.equal(calls.length,0);
});
test('unconfirmed existing users are not silently confirmed and failed grants remain retryable',async()=>{
 const existing=fixture({users:[{...user,email_confirmed_at:null}]});await assert.rejects(provisionOwner(existing.db,{email,create:true}),/confirm/);assert.equal(existing.calls.length,0);
 const failing=fixture({failGrant:true});await assert.rejects(provisionOwner(failing.db,{email,password:'fixture',create:true}),/safe retry/);assert.equal(failing.calls.filter(call=>call.kind==='create').length,1);
});
