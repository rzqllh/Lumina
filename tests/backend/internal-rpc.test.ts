// @vitest-environment node
import {afterEach,describe,expect,it} from 'vitest';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import type {D1Database,D1PreparedStatement,D1Result,SqlValue} from '../../backend/src/db/d1';
import type {RpcContext} from '../../backend/src/db/context';
import {internalRpcHandlers} from '../../backend/src/modules/internal-rpc/internal-rpc';

const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const A=id(1),B=id(2),OWNER=id(3),OUTSIDER=id(4),CLIENT_A=id(5),CLIENT_B=id(6);
const PROJECT=id(7),FOREIGN_PROJECT=id(8),SERVICE=id(9),PACKAGE=id(10),FOREIGN_PACKAGE=id(11),TEMPLATE=id(12),FOREIGN_TEMPLATE=id(13),STAGE=id(14),TASK=id(15),DELIVERABLE=id(16),FOREIGN_DELIVERABLE=id(17);
const handles:DatabaseSync[]=[];

// Real SQLite statements and transaction rollback; this adapter mimics the D1 binding
// contract without a live Cloudflare resource. The actual D1 migration is loaded.
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 handles.push(sqlite);
 sqlite.exec(readFileSync(new URL('../../backend/migrations/0001_initial.sql',import.meta.url),'utf8'));
 const execute=(sql:string,values:SqlValue[])=>{
  const results=sqlite.prepare(sql).all(...values as (string|number|null)[]) as Record<string,unknown>[];
  const changes=Number(sqlite.prepare('SELECT changes() AS count').get()?.count??0);
  return {success:true,results,meta:{changes}};
 };
 class Statement implements D1PreparedStatement{
  constructor(private sql:string,private values:SqlValue[]=[]){}
  bind(...values:SqlValue[]){return new Statement(this.sql,values);}
  async first<T>(column?:string){const row=execute(this.sql,this.values).results[0];return (column?row?.[column]:row) as T??null;}
  async all<T>():Promise<D1Result<T>>{return execute(this.sql,this.values) as D1Result<T>;}
  async run<T>():Promise<D1Result<T>>{return execute(this.sql,this.values) as D1Result<T>;}
  execute(){return execute(this.sql,this.values);}
 }
 const controls:{beforeBatch?:()=>void}={};
 const db:D1Database={
  prepare(sql){return new Statement(sql);},
  async batch<T>(statements:D1PreparedStatement[]){
   controls.beforeBatch?.();controls.beforeBatch=undefined;
   sqlite.exec('BEGIN');
   try{const results=statements.map(statement=>(statement as Statement).execute()) as D1Result<T>[];sqlite.exec('COMMIT');return results;}
   catch(error){sqlite.exec('ROLLBACK');throw error;}
  }
 };
 const run=(sql:string,...args:(string|number|null)[])=>sqlite.prepare(sql).run(...args);
 const rows=(sql:string,...args:(string|number|null)[])=>sqlite.prepare(sql).all(...args);
 run('INSERT INTO users(id,google_sub,email) VALUES(?,?,?),(?,?,?)',OWNER,'owner-fixture','owner@example.test',OUTSIDER,'outsider-fixture','outside@example.test');
 run('INSERT INTO workspaces(id,name) VALUES(?,?),(?,?)',A,'Workspace A',B,'Workspace B');
 run('INSERT INTO workspace_members(workspace_id,user_id,role) VALUES(?,?,?),(?,?,?)',A,OWNER,'owner',B,OUTSIDER,'owner');
 run('INSERT INTO clients(id,workspace_id,display_name) VALUES(?,?,?),(?,?,?)',CLIENT_A,A,'Client A',CLIENT_B,B,'Client B');
 run('INSERT INTO projects(id,workspace_id,client_id,title,status) VALUES(?,?,?,?,?),(?,?,?,?,?)',PROJECT,A,CLIENT_A,'Project A','active',FOREIGN_PROJECT,B,CLIENT_B,'Foreign Project','active');
 run('INSERT INTO services(id,workspace_id,label,default_unit_price) VALUES(?,?,?,?)',SERVICE,A,'Production',300);
 run('INSERT INTO packages(id,workspace_id,name,description,is_active) VALUES(?,?,?,?,?),(?,?,?,?,?)',PACKAGE,A,'Production pack','Original',0,FOREIGN_PACKAGE,B,'Foreign pack',null,1);
 run('INSERT INTO package_items(package_id,service_id,label,quantity,unit_price,description,position) VALUES(?,?,?,?,?,?,?),(?,?,?,?,?,?,?)',PACKAGE,SERVICE,'Shoot',2,300,'Shoot description',1,PACKAGE,null,'Edit',1,400,'Edit description',2);
 run('INSERT INTO workflow_templates(id,workspace_id,name) VALUES(?,?,?),(?,?,?)',TEMPLATE,A,'Template A',FOREIGN_TEMPLATE,B,'Foreign template');
 run('INSERT INTO workflow_template_stages(workflow_template_id,label,position) VALUES(?,?,?),(?,?,?)',TEMPLATE,'Draft',10,TEMPLATE,'Review',20);
 run('INSERT INTO project_workflow_stages(id,workspace_id,project_id,label,position,status) VALUES(?,?,?,?,?,?)',STAGE,A,PROJECT,'Existing',5,'active');
 run('INSERT INTO tasks(id,workspace_id,project_id,stage_id,title) VALUES(?,?,?,?,?)',TASK,A,PROJECT,STAGE,'Existing task');
 run('INSERT INTO deliverables(id,workspace_id,project_id,label,status) VALUES(?,?,?,?,?),(?,?,?,?,?)',DELIVERABLE,A,PROJECT,'Deliverable A','planned',FOREIGN_DELIVERABLE,B,FOREIGN_PROJECT,'Foreign deliverable','planned');
 const context:RpcContext={db,userId:OWNER};
 const invoke=(name:string,args:Record<string,unknown>,ctx=context)=>internalRpcHandlers[name]!(ctx,args);
 return {sqlite,db,controls,run,rows,invoke,context};
}
afterEach(()=>{while(handles.length)handles.pop()!.close();});

describe('D1 internal transactional RPCs',()=>{
 it('duplicates package and ordered snapshot items with new IDs and preserved nullable service refs',async()=>{
  const f=fixture();
  const clone=await f.invoke('duplicate_package',{p_workspace_id:A,p_package_id:PACKAGE,p_new_name:null});
  expect(clone).toMatch(/^[0-9a-f-]{36}$/); expect(clone).not.toBe(PACKAGE);
  expect(f.rows('SELECT name,description,is_active FROM packages WHERE id=?',String(clone))).toEqual([{name:'Production pack (Copy)',description:'Original',is_active:1}]);
  expect(f.rows('SELECT service_id,label,quantity,unit_price,description,position FROM package_items WHERE package_id=? ORDER BY position',String(clone))).toEqual([
   {service_id:SERVICE,label:'Shoot',quantity:2,unit_price:300,description:'Shoot description',position:1},
   {service_id:null,label:'Edit',quantity:1,unit_price:400,description:'Edit description',position:2},
  ]);
  expect(f.rows('SELECT id FROM package_items WHERE package_id=?',String(clone)).every(row=>!f.rows('SELECT id FROM package_items WHERE package_id=?',PACKAGE).some(old=>old.id===row.id))).toBe(true);
 });
 it('appends package pricing rows atomically, without touching existing rows or mutating snapshots after catalog edit',async()=>{
  const f=fixture();
  f.run('INSERT INTO project_services(workspace_id,project_id,label,quantity,unit_price,position) VALUES(?,?,?,?,?,?)',A,PROJECT,'Existing',2,50,4);
  expect(await f.invoke('apply_package_to_project',{p_workspace_id:A,p_project_id:PROJECT,p_package_id:PACKAGE})).toBe(2);
  f.run('UPDATE package_items SET unit_price=999 WHERE package_id=?',PACKAGE);
  expect(f.rows('SELECT label,quantity,unit_price,subtotal,adjustment_amount,position,source_package_id,source_service_id FROM project_services WHERE project_id=? ORDER BY position',PROJECT)).toEqual([
   {label:'Existing',quantity:2,unit_price:50,subtotal:100,adjustment_amount:0,position:4,source_package_id:null,source_service_id:null},
   {label:'Shoot',quantity:2,unit_price:300,subtotal:600,adjustment_amount:0,position:5,source_package_id:PACKAGE,source_service_id:SERVICE},
   {label:'Edit',quantity:1,unit_price:400,subtotal:400,adjustment_amount:0,position:6,source_package_id:PACKAGE,source_service_id:null},
  ]);
 });
 it('applies workflow in append and replace modes, preserves tasks but unlinks prior stage on replace',async()=>{
  const f=fixture();
  expect(await f.invoke('apply_workflow_template_to_project',{p_project_id:PROJECT,p_template_id:TEMPLATE,p_mode:'append'})).toMatchObject([
   {label:'Draft',position:6,status:'not_started',source_template_id:TEMPLATE},{label:'Review',position:7,status:'not_started',source_template_id:TEMPLATE}
  ]);
  expect(f.rows('SELECT stage_id FROM tasks WHERE id=?',TASK)).toEqual([{stage_id:STAGE}]);
  expect(await f.invoke('apply_workflow_template_to_project',{p_project_id:PROJECT,p_template_id:TEMPLATE,p_mode:'replace'})).toMatchObject([
   {label:'Draft',position:1,status:'not_started'},{label:'Review',position:2,status:'not_started'}
  ]);
  expect(f.rows('SELECT stage_id FROM tasks WHERE id=?',TASK)).toEqual([{stage_id:null}]);
 });
 it('rolls back unlink, delete and stage insert together if a later workflow mutation fails',async()=>{
  const f=fixture();
  f.sqlite.exec("CREATE TRIGGER fixture_abort_stage BEFORE INSERT ON project_workflow_stages WHEN NEW.label='Review' BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
  await expect(f.invoke('apply_workflow_template_to_project',{p_project_id:PROJECT,p_template_id:TEMPLATE,p_mode:'replace'})).rejects.toThrow();
  expect(f.rows('SELECT id,label FROM project_workflow_stages WHERE project_id=?',PROJECT)).toEqual([{id:STAGE,label:'Existing'}]);
  expect(f.rows('SELECT stage_id FROM tasks WHERE id=?',TASK)).toEqual([{stage_id:STAGE}]);
 });
 it('generates revision numbers in serial transactions and synchronizes deliverable status',async()=>{
  const f=fixture();
  const versions=await Promise.all([f.invoke('create_deliverable_revision',{p_deliverable_id:DELIVERABLE,p_feedback:'First revision',p_due_date:'2027-01-01'}),f.invoke('create_deliverable_revision',{p_deliverable_id:DELIVERABLE,p_feedback:'Second revision',p_due_date:null})]);
  expect(versions).toMatchObject([{revision_number:1,feedback:'First revision',due_date:'2027-01-01',status:'requested'},{revision_number:2,feedback:'Second revision',due_date:null,status:'requested'}]);
  expect(f.rows('SELECT status FROM deliverables WHERE id=?',DELIVERABLE)).toEqual([{status:'revision_requested'}]);
 });
 it('rolls back a created revision if parent deliverable status update fails',async()=>{
  const f=fixture();
  f.sqlite.exec("CREATE TRIGGER fixture_abort_deliverable BEFORE UPDATE ON deliverables WHEN NEW.status='revision_requested' BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
  await expect(f.invoke('create_deliverable_revision',{p_deliverable_id:DELIVERABLE,p_feedback:'Feedback text'})).rejects.toThrow();
  expect(f.rows('SELECT id FROM revisions WHERE deliverable_id=?',DELIVERABLE)).toHaveLength(0);
  expect(f.rows('SELECT status FROM deliverables WHERE id=?',DELIVERABLE)).toEqual([{status:'planned'}]);
 });
 it('enforces caller identity, tenant matching and strict arguments for every RPC; no foreign data changes',async()=>{
  const f=fixture();
  const cases:[string,Record<string,unknown>][]=[
   ['duplicate_package',{p_workspace_id:A,p_package_id:FOREIGN_PACKAGE}],
   ['apply_package_to_project',{p_workspace_id:A,p_project_id:PROJECT,p_package_id:FOREIGN_PACKAGE}],
   ['apply_package_to_project',{p_workspace_id:A,p_project_id:FOREIGN_PROJECT,p_package_id:PACKAGE}],
   ['apply_workflow_template_to_project',{p_project_id:PROJECT,p_template_id:FOREIGN_TEMPLATE,p_mode:'replace'}],
   ['apply_workflow_template_to_project',{p_project_id:FOREIGN_PROJECT,p_template_id:TEMPLATE,p_mode:'replace'}],
   ['create_deliverable_revision',{p_deliverable_id:FOREIGN_DELIVERABLE,p_feedback:'Feedback text'}],
   ['close_project',{p_project_id:FOREIGN_PROJECT}],
   ['force_close_project',{p_project_id:FOREIGN_PROJECT,p_reason:'Reason text'}],
   ['reopen_project',{p_project_id:FOREIGN_PROJECT}],
  ];
  for(const [name,args] of cases)await expect(f.invoke(name,args)).rejects.toThrow();
  await expect(f.invoke('duplicate_package',{p_workspace_id:A,p_package_id:PACKAGE},{...f.context,userId:null})).rejects.toThrow();
  await expect(f.invoke('apply_workflow_template_to_project',{p_project_id:PROJECT,p_template_id:TEMPLATE,p_mode:'invalid'})).rejects.toThrow();
  await expect(f.invoke('create_deliverable_revision',{p_deliverable_id:DELIVERABLE,p_feedback:'Feedback text',p_due_date:'2026-02-31'})).rejects.toThrow();
  await expect(f.invoke('reopen_project',{p_project_id:PROJECT,userId:OUTSIDER})).rejects.toThrow();
  expect(f.rows('SELECT id,status FROM projects WHERE id=?',FOREIGN_PROJECT)).toEqual([{id:FOREIGN_PROJECT,status:'active'}]);
  expect(f.rows('SELECT id FROM packages')).toHaveLength(2);
  expect(f.rows('SELECT stage_id FROM tasks WHERE id=?',TASK)).toEqual([{stage_id:STAGE}]);
 });
 it('rechecks membership inside the write transaction after a concurrent revocation',async()=>{
  const f=fixture();
  f.controls.beforeBatch=()=>f.run('DELETE FROM workspace_members WHERE workspace_id=? AND user_id=?',A,OWNER);
  await expect(f.invoke('duplicate_package',{p_workspace_id:A,p_package_id:PACKAGE})).rejects.toThrow();
  expect(f.rows('SELECT id FROM packages')).toHaveLength(2);
 });
 it('requires approved deliverables and fully paid amount, preserves force-close reason, and reopens without deleting data',async()=>{
  const f=fixture();
  f.run('INSERT INTO project_services(workspace_id,project_id,label,quantity,unit_price) VALUES(?,?,?,?,?)',A,PROJECT,'Contract',2,500);
  await expect(f.invoke('close_project',{p_project_id:PROJECT})).rejects.toThrow();
  f.run("UPDATE deliverables SET status='approved' WHERE id=?",DELIVERABLE);
  await expect(f.invoke('close_project',{p_project_id:PROJECT})).rejects.toThrow();
  f.run("INSERT INTO payments(workspace_id,project_id,amount,status,due_date) VALUES(?,?,?,'paid','2026-01-01')",A,PROJECT,1000);
  expect(await f.invoke('close_project',{p_project_id:PROJECT})).toMatchObject({id:PROJECT,status:'closed'});
  expect(await f.invoke('reopen_project',{p_project_id:PROJECT})).toMatchObject({id:PROJECT,status:'active'});
  await expect(f.invoke('force_close_project',{p_project_id:PROJECT,p_reason:'   '})).rejects.toThrow();
  expect(await f.invoke('force_close_project',{p_project_id:PROJECT,p_reason:'  Client paused work  '})).toMatchObject({id:PROJECT,status:'force_closed',force_close_reason:'Client paused work'});
  await expect(f.invoke('apply_package_to_project',{p_workspace_id:A,p_project_id:PROJECT,p_package_id:PACKAGE})).rejects.toThrow();
  await expect(f.invoke('apply_workflow_template_to_project',{p_project_id:PROJECT,p_template_id:TEMPLATE,p_mode:'replace'})).rejects.toThrow();
  await expect(f.invoke('create_deliverable_revision',{p_deliverable_id:DELIVERABLE,p_feedback:'Feedback text'})).rejects.toThrow();
  expect(await f.invoke('reopen_project',{p_project_id:PROJECT})).toMatchObject({id:PROJECT,status:'active',force_close_reason:'Client paused work'});
  expect(f.rows('SELECT amount,status FROM payments WHERE project_id=?',PROJECT)).toEqual([{amount:1000,status:'paid'}]);
 });
});

describe('D1 closure contract repairs',()=>{
 it('uses net contract value: discount permits exact settlement, extra charge blocks underpayment',async()=>{
  const discounted=fixture();
  discounted.run("UPDATE deliverables SET status='approved' WHERE id=?",DELIVERABLE);
  discounted.run('INSERT INTO project_services(workspace_id,project_id,label,quantity,unit_price,adjustment_amount) VALUES(?,?,?,?,?,?)',A,PROJECT,'Discounted contract',2,500,-200);
  discounted.run("INSERT INTO payments(workspace_id,project_id,amount,status,due_date) VALUES(?,?,?,'paid','2026-01-01')",A,PROJECT,800);
  expect(await discounted.invoke('close_project',{p_project_id:PROJECT})).toMatchObject({status:'closed'});
  const extra=fixture();
  extra.run("UPDATE deliverables SET status='approved' WHERE id=?",DELIVERABLE);
  extra.run('INSERT INTO project_services(workspace_id,project_id,label,quantity,unit_price,adjustment_amount) VALUES(?,?,?,?,?,?)',A,PROJECT,'Extra contract',2,500,200);
  extra.run("INSERT INTO payments(workspace_id,project_id,amount,status,due_date) VALUES(?,?,?,'paid','2026-01-01')",A,PROJECT,1000);
  await expect(extra.invoke('close_project',{p_project_id:PROJECT})).rejects.toThrow(/outstanding/i);
  extra.run("INSERT INTO payments(workspace_id,project_id,amount,status,due_date) VALUES(?,?,?,'paid','2026-01-01')",A,PROJECT,200);
  expect(await extra.invoke('close_project',{p_project_id:PROJECT})).toMatchObject({status:'closed'});
 });
 it('compares exact integer money inside SQLite instead of floating point or JS aggregate rounding',async()=>{
  const f=fixture(),amount=9007199254740000;
  f.run("UPDATE deliverables SET status='approved' WHERE id=?",DELIVERABLE);
  f.run('INSERT INTO project_services(workspace_id,project_id,label,quantity,unit_price,adjustment_amount) VALUES(?,?,?,?,?,?)',A,PROJECT,'High value contract',1,amount,1);
  f.run("INSERT INTO payments(workspace_id,project_id,amount,status,due_date) VALUES(?,?,?,'paid','2026-01-01')",A,PROJECT,amount);
  await expect(f.invoke('close_project',{p_project_id:PROJECT})).rejects.toThrow(/outstanding/i);
  f.run("INSERT INTO payments(workspace_id,project_id,amount,status,due_date) VALUES(?,?,?,'paid','2026-01-01')",A,PROJECT,1);
  expect(await f.invoke('close_project',{p_project_id:PROJECT})).toMatchObject({status:'closed'});
 });
 it('restricts force-close to workspace owner while ordinary close/reopen remain available to members',async()=>{
  const f=fixture();
  f.run("INSERT INTO workspace_members(workspace_id,user_id,role) VALUES(?,?,'member')",A,OUTSIDER);
  const member={...f.context,userId:OUTSIDER};
  await expect(f.invoke('force_close_project',{p_project_id:PROJECT,p_reason:'Reason from member'},member)).rejects.toMatchObject({status:403});
  expect(await f.invoke('force_close_project',{p_project_id:PROJECT,p_reason:'Owner decision'})).toMatchObject({status:'force_closed',force_close_reason:'Owner decision'});
  expect(await f.invoke('reopen_project',{p_project_id:PROJECT},member)).toMatchObject({status:'active'});
  f.run("UPDATE deliverables SET status='approved' WHERE id=?",DELIVERABLE);
  expect(await f.invoke('close_project',{p_project_id:PROJECT},member)).toMatchObject({status:'closed'});
 });
});

describe('atomic multi-step mutations',()=>{
 const item=(label:string)=>({label,quantity:1,unit_price:100});
 it('creates package and replaces items atomically, rollback preserves previous header/items',async()=>{
  const f=fixture();
  const created=await f.invoke('create_package',{input:{workspace_id:A,name:'New pack',items:[item('First')]}}) as {id:string};
  expect(f.rows('SELECT label FROM package_items WHERE package_id=?',created.id)).toEqual([{label:'First'}]);
  f.sqlite.exec("CREATE TRIGGER abort_item BEFORE INSERT ON package_items WHEN NEW.label='Fail' BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
  await expect(f.invoke('update_package',{workspaceId:A,packageId:created.id,input:{name:'Changed',items:[item('Fail')]}})).rejects.toThrow();
  expect(f.rows('SELECT name FROM packages WHERE id=?',created.id)).toEqual([{name:'New pack'}]);
  expect(f.rows('SELECT label FROM package_items WHERE package_id=?',created.id)).toEqual([{label:'First'}]);
  await expect(f.invoke('create_package',{input:{workspace_id:A,name:'Failed pack',items:[item('Fail')]}})).rejects.toThrow();
  expect(f.rows("SELECT id FROM packages WHERE name='Failed pack'")).toEqual([]);
  expect(await f.invoke('update_package',{workspaceId:A,packageId:created.id,input:{name:'Changed',items:[]}})).toMatchObject({name:'Changed',is_active:true});
  expect(f.rows('SELECT label FROM package_items WHERE package_id=?',created.id)).toEqual([]);
 });
 it('creates and updates workflow template stages with rollback',async()=>{
  const f=fixture();
  const created=await f.invoke('create_workflow_template',{input:{workspace_id:A,name:'New template',stages:[{label:'First',position:1}]}}) as {id:string};
  expect(created).toMatchObject({workflow_template_stages:[{label:'First',position:1}]});
  f.sqlite.exec("CREATE TRIGGER abort_template_stage BEFORE INSERT ON workflow_template_stages WHEN NEW.label='Fail' BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
  await expect(f.invoke('update_workflow_template',{workspaceId:A,templateId:created.id,input:{name:'Changed',stages:[{label:'Fail',position:1}]}})).rejects.toThrow();
  expect(f.rows('SELECT name FROM workflow_templates WHERE id=?',created.id)).toEqual([{name:'New template'}]);
  expect(f.rows('SELECT label FROM workflow_template_stages WHERE workflow_template_id=?',created.id)).toEqual([{label:'First'}]);
  const updated=await f.invoke('update_workflow_template',{workspaceId:A,templateId:created.id,input:{description:'New desc'}});
  expect(updated).toMatchObject({description:'New desc',workflow_template_stages:[{label:'First'}]});
 });
 it('sets exactly one primary contact, and rolls back on invalid replacement or mismatched client',async()=>{
  const f=fixture();
  const first=await f.invoke('create_contact',{input:{workspace_id:A,client_id:CLIENT_A,name:'First',is_primary:true}}) as {id:string};
  const second=await f.invoke('create_contact',{input:{workspace_id:A,client_id:CLIENT_A,name:'Second'}}) as {id:string};
  f.sqlite.exec("CREATE TRIGGER abort_contact BEFORE UPDATE ON client_contacts WHEN NEW.name='Fail' BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
  await expect(f.invoke('update_contact',{workspaceId:A,clientId:CLIENT_A,contactId:second.id,input:{name:'Fail',is_primary:true}})).rejects.toThrow();
  expect(f.rows('SELECT id FROM client_contacts WHERE is_primary=1')).toEqual([{id:first.id}]);
  await expect(f.invoke('update_contact',{workspaceId:A,clientId:CLIENT_B,contactId:second.id,input:{is_primary:true}})).rejects.toMatchObject({status:404});
  expect(await f.invoke('update_contact',{workspaceId:A,clientId:CLIENT_A,contactId:second.id,input:{is_primary:true}})).toMatchObject({id:second.id,is_primary:true});
  expect(f.rows('SELECT id FROM client_contacts WHERE is_primary=1')).toEqual([{id:second.id}]);
 });
 it('reorders stages only when every requested ID belongs to the same authorized project',async()=>{
  const f=fixture(), second=id(30), foreign=id(31);
  f.run('INSERT INTO project_workflow_stages(id,workspace_id,project_id,label,position) VALUES(?,?,?,?,?),(?,?,?,?,?)',second,A,PROJECT,'Second',6,foreign,B,FOREIGN_PROJECT,'Foreign',0);
  await expect(f.invoke('reorder_project_stages',{workspaceId:A,projectId:PROJECT,stageOrders:[{id:STAGE,position:8},{id:foreign,position:9}]})).rejects.toThrow();
  expect(f.rows('SELECT position FROM project_workflow_stages WHERE id=?',STAGE)).toEqual([{position:5}]);
  await f.invoke('reorder_project_stages',{workspaceId:A,projectId:PROJECT,stageOrders:[{id:STAGE,position:6},{id:second,position:5}]});
  expect(f.rows('SELECT id,position FROM project_workflow_stages WHERE project_id=? ORDER BY position',PROJECT)).toEqual([{id:second,position:5},{id:STAGE,position:6}]);
 });
});
