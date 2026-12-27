import { createFilesApi } from '../src/domain/adapters/files-api.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRepository } from '../src/db/repository.ts';
import { createTestD1 } from './helpers/sqlite-d1.ts';
import { ApiError } from '../src/db/context.ts';

async function fixture(){
 const db=createTestD1();
 const userA=crypto.randomUUID(),userB=crypto.randomUUID(),wsA=crypto.randomUUID(),wsB=crypto.randomUUID();
 for(const [user,ws] of [[userA,wsA],[userB,wsB]]){
  await db.batch([
   db.prepare('INSERT INTO users(id,google_sub,email) VALUES(?,?,?)').bind(user,user,user+'@example.invalid'),
   db.prepare('INSERT INTO workspaces(id,name) VALUES(?,?)').bind(ws,'Fixture workspace'),
   db.prepare('INSERT INTO workspace_members(workspace_id,user_id,role) VALUES(?,?,?)').bind(ws,user,'owner'),
  ]);
 }
 const a=createRepository({db,userId:userA},{}),b=createRepository({db,userId:userB},{});
 return {db,a,b,userA,userB,wsA,wsB};
}
test('schema creates canonical project brief and prevents cross-tenant relationships',async()=>{
 const {db,a,b,wsA,wsB}=await fixture();
 try{
  const clientA=(await a.from('clients').insert({workspace_id:wsA,display_name:'Client A'}).select().single()).data;
  const clientB=(await b.from('clients').insert({workspace_id:wsB,display_name:'Client B'}).select().single()).data;
  assert.match(clientA.id,/^[0-9a-f-]{36}$/);
  const forbidden=await a.from('projects').insert({workspace_id:wsA,client_id:clientB.id,title:'Bad project'}).select().single();
  assert.equal(forbidden.error?.status,409);
  const valid=await a.from('projects').insert({workspace_id:wsA,client_id:clientA.id,title:'Fixture'}).select('*, client:clients(display_name)').single();
  assert.equal(valid.error,null);
  assert.equal(valid.data.client.display_name,'Client A');
  const brief=await a.from('briefs').select('*, sections:brief_sections(*,fields:brief_fields(*))').eq('project_id',valid.data.id).single();
  assert.equal(brief.data.title,'Fixture Brief');assert.deepEqual(brief.data.sections,[]);
  const hidden=await b.from('projects').select().eq('id',valid.data.id).maybeSingle();
  assert.equal(hidden.data,null);
 }finally{db.close();}
});
test('repository tenant checks protect bulk insert and parent-owned child rows',async()=>{
 const {db,a,b,wsA,wsB}=await fixture();
 try{
  const fail=await a.from('clients').insert([{workspace_id:wsA,display_name:'Good'},{workspace_id:wsB,display_name:'Bad'}]);
  assert.equal(fail.error?.status,403);
  assert.deepEqual((await a.from('clients').select()).data,[]);
  const pkg=(await b.from('packages').insert({workspace_id:wsB,name:'B package'}).select().single()).data;
  assert.equal((await a.from('package_items').insert({package_id:pkg.id,label:'Foreign item'})).error?.status,403);
  const item=await b.from('package_items').insert({package_id:pkg.id,label:'Owned item'}).select().single();
  assert.equal(item.error,null);
  assert.deepEqual((await a.from('package_items').select()).data,[]);
  const update=await a.from('package_items').update({label:'Tampered'}).eq('id',item.data.id).select().single();
  assert.equal(update.error?.status,404);
  const read=await b.from('package_items').select().eq('id',item.data.id).single();
  assert.equal(read.data.label,'Owned item');
 }finally{db.close();}
});
test('relation hydration is scoped; subtotal/database freeze and booleans preserved',async()=>{
 const {db,a,wsA}=await fixture();
 try{
  const client=(await a.from('clients').insert({workspace_id:wsA,display_name:'Fixture'}).select().single()).data;
  assert.equal(client.is_archived,false);
  const project=(await a.from('projects').insert({workspace_id:wsA,client_id:client.id,title:'Fixture'}).select().single()).data;
  const service=(await a.from('project_services').insert({workspace_id:wsA,project_id:project.id,label:'Line',quantity:2,unit_price:180}).select().single()).data;
  assert.equal(service.subtotal,360);
  const updated=await a.from('project_services').update({quantity:3}).eq('id',service.id).select().single();
  assert.equal(updated.data.subtotal,540);
  await a.from('projects').update({status:'force_closed'}).eq('id',project.id);
  const frozen=await a.from('deliverables').insert({workspace_id:wsA,project_id:project.id,label:'Frozen'}).select().single();
  assert.equal(frozen.error?.status,409);
  const anon=createRepository({db,userId:null},{});
  const denied=await anon.from('clients').select();
  assert.equal(denied.error?.status,401);
  assert.throws(()=>a.from('auth_sessions'),ApiError);
 }finally{db.close();}
});


test('new file references are not share eligible without explicit selection permission',async()=>{
 const {db,a,wsA}=await fixture();
 try {
  const client=(await a.from('clients').insert({workspace_id:wsA,display_name:'Fixture'}).select().single()).data;
  const project=(await a.from('projects').insert({workspace_id:wsA,client_id:client.id,title:'Fixture'}).select().single()).data;
  const file=await createFilesApi(a).createFileReference({workspace_id:wsA,project_id:project.id,provider:'external_url',display_name:'Fixture',url_or_path:'https://example.test/file'});
  assert.equal(file.is_client_visible,false);
 }finally{db.close();}
});
