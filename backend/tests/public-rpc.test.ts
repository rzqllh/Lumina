import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createPublicFixture } from './helpers/public-fixture-d1.ts';
import { publicRpcHandlers as handlers } from '../src/modules/public-rpc/public-rpc.ts';
import type { RpcContext } from '../src/db/context.ts';

const schema=readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8')+'\n'+readFileSync(new URL('../migrations/0003_selected_shares.sql',import.meta.url),'utf8');
type Link={link_id:string;raw_token?:string;is_existing:boolean;expires_at:string|null};
async function fixture() {
  const db=createPublicFixture(schema);
  const raw=async (sql:string,...params:(string|number|null)[])=>db.prepare(sql).bind(...params).run();
  for(const [u,w,c,p] of [['owner-a','wa','ca','pa'],['owner-b','wb','cb','pb']]) {
    await raw('INSERT INTO users(id,google_sub,email) VALUES(?,?,?)',u,u,u+'@example.test');
    await raw('INSERT INTO workspaces(id,name) VALUES(?,?)',w,w);
    await raw('INSERT INTO workspace_members(workspace_id,user_id) VALUES(?,?)',w,u);
    await raw('INSERT INTO clients(id,workspace_id,display_name,email,notes) VALUES(?,?,?,?,?)',c,w,'Client '+w,'private@example.test','client secret');
    await raw('INSERT INTO projects(id,workspace_id,client_id,title) VALUES(?,?,?,?)',p,w,c,'Project '+w);
  }
  const brief=(await db.prepare("SELECT id FROM briefs WHERE project_id='pa'").first<{id:string}>())!.id;
  const otherBrief=(await db.prepare("SELECT id FROM briefs WHERE project_id='pb'").first<{id:string}>())!.id;
  await raw('INSERT INTO brief_sections(id,brief_id,label) VALUES(?,?,?)','sa',brief,'Questions');
  await raw('INSERT INTO brief_sections(id,brief_id,label) VALUES(?,?,?)','private-section',brief,'Private section title');
  await raw('INSERT INTO brief_sections(id,brief_id,label) VALUES(?,?,?)','sb',otherBrief,'Other tenant');
  for(const [f,s,label,visibility,value,required] of [
    ['required','sa','Mandatory','client_must_fill',null,1],['optional','sa','Optional','client_can_fill','"initial"',0],
    ['view-only','sa','View','client_can_view','"read only"',0],['internal','private-section','Internal','internal_only','"secret"',0],
    ['foreign','sb','Foreign','client_can_fill','"another tenant"',0],
  ] as const) {
    await raw('INSERT INTO brief_fields(id,section_id,field_type,label,visibility,value,is_required) VALUES(?,?,?,?,?,?,?)',f,s,'short_text',label,visibility,value,required);
  }
  const owner:RpcContext={db,userId:'owner-a'}, other:RpcContext={db,userId:'owner-b'}, anonymous:RpcContext={db,userId:null};
  const call=(name:string,ctx:RpcContext,args:Record<string,unknown>)=>handlers[name](ctx,args);
  const briefLink=async()=>await call('generate_brief_share_link',owner,{p_project_id:'pa'}) as Link;
  const statusLink=async(items: Array<{kind:string;id:string}>, expiresInDays:number|null=7, replaceLinkId?:string)=>await call('generate_project_status_share_link',owner,{p_project_id:'pa',p_items:items,p_expires_in_days:expiresInDays,p_replace_link_id:replaceLinkId}) as Link;
  return {db,raw,owner,other,anonymous,call,briefLink,statusLink,brief,otherBrief};
}

test('share tokens are purpose-scoped, hashed, single active, revocable and renewed after expiry',async()=>{
  const f=await fixture();
  try {
    await assert.rejects(f.call('generate_brief_share_link',f.other,{p_project_id:'pa'}),{status:403});
    await assert.rejects(f.call('generate_brief_share_link',f.anonymous,{p_project_id:'pa'}),{status:401});
    const [first,second]=await Promise.all([f.briefLink(),f.briefLink()]);
    const fresh=first.raw_token?first:second;
    const existing=first.raw_token?second:first;
    assert.match(fresh.raw_token!,/^[a-f0-9]{32}$/);
    assert.equal(existing.raw_token,undefined);
    assert.equal(existing.link_id,fresh.link_id);
    const stored=await f.db.prepare('SELECT * FROM public_share_links').first<Record<string,unknown>>();
    assert.notEqual(stored?.token_hash,fresh.raw_token);
    assert.equal(String(stored?.token_hash).length,64);
    assert.equal(JSON.stringify(stored).includes(fresh.raw_token!),false);
    await assert.rejects(f.call('get_public_project_status',f.anonymous,{p_token:fresh.raw_token}),{status:404});
    await assert.rejects(f.call('revoke_project_share_link',f.other,{p_link_id:fresh.link_id}),{status:403});
    await f.raw("UPDATE public_share_links SET expires_at='2000-01-01T00:00:00.000Z' WHERE id=?",fresh.link_id);
    await assert.rejects(f.call('get_public_brief_intake',f.anonymous,{p_token:fresh.raw_token}),{status:404});
    const renewed=await f.briefLink();
    assert.ok(renewed.raw_token);
    assert.notEqual(renewed.link_id,fresh.link_id);
    assert.equal((await f.db.prepare('SELECT count(*) AS count FROM public_share_links WHERE is_active=1').first<{count:number}>())?.count,1);
    await f.call('revoke_project_share_link',f.owner,{p_link_id:renewed.link_id});
    await assert.rejects(f.call('submit_public_brief',f.anonymous,{p_token:renewed.raw_token,p_answers:{required:'hello'}}),{status:404});
  } finally {f.db.close();}
});

test('public brief allowlist and immutable submission review deny forged and cross-tenant fields',async()=>{
  const f=await fixture();
  try {
    const link=await f.briefLink();
    const view=await f.call('get_public_brief_intake',f.anonymous,{p_token:link.raw_token}) as {sections:Array<{id:string;fields:Array<{id:string;is_required:boolean;value:unknown}>}>};
    assert.deepEqual(view.sections.map(s=>s.id),['sa']);
    assert.equal(JSON.stringify(view).includes('secret'),false);
    assert.equal(JSON.stringify(view).includes('another tenant'),false);
    assert.equal(view.sections[0].fields.find(field=>field.id==='required')?.is_required,true);
    for(const p_answers of [
      {required:'  '},{required:[]},{required:'ok',internal:'attack'},{required:'ok',foreign:'attack'},
      {required:'ok','view-only':'changed'},
    ]) await assert.rejects(f.call('submit_public_brief',f.anonymous,{p_token:link.raw_token,p_answers}),{status:400});
    assert.equal((await f.db.prepare('SELECT count(*) AS count FROM brief_submissions').first<{count:number}>())?.count,0);
    const result=await f.call('submit_public_brief',f.anonymous,{p_token:link.raw_token,p_answers:{required:'real answer',optional:'reject','view-only':'read only'}}) as {submission_id:string};
    const saved=await f.db.prepare('SELECT submitted_values FROM brief_submissions WHERE id=?').bind(result.submission_id).first<{submitted_values:string}>();
    assert.deepEqual(JSON.parse(saved!.submitted_values),{required:'real answer',optional:'reject'});
    assert.equal((await f.db.prepare("SELECT value FROM brief_fields WHERE id='required'").first<{value:null}>())?.value,null);
    const review=(accepted_fields:unknown,ctx=f.owner)=>f.call('apply_brief_submission_review',ctx,{p_submission_id:result.submission_id,p_accepted_fields:accepted_fields});
    await assert.rejects(review([{field_id:'required',value:'forged'}]),{status:400});
    await assert.rejects(review([{field_id:'foreign',value:'another tenant'}]),{status:400});
    await assert.rejects(review([{field_id:'required',value:'real answer'}],f.other),{status:403});
    await assert.rejects(review([{field_id:'required',value:'real answer'},{field_id:'required',value:'real answer'}]),{status:400});
    assert.deepEqual(await review([{field_id:'required',value:'real answer'}]),{success:true,fields_applied:1});
    assert.equal((await f.db.prepare("SELECT value FROM brief_fields WHERE id='required'").first<{value:string}>())?.value,'"real answer"');
    assert.equal((await f.db.prepare("SELECT value FROM brief_fields WHERE id='optional'").first<{value:string}>())?.value,'"initial"');
    assert.deepEqual((await f.db.prepare('SELECT field_id,decision FROM brief_submission_reviews ORDER BY field_id').all()).results.map(r=>({...r})),[{field_id:'optional',decision:'rejected'},{field_id:'required',decision:'accepted'}]);
    assert.equal((await f.db.prepare('SELECT submitted_values FROM brief_submissions WHERE id=?').bind(result.submission_id).first<{submitted_values:string}>())?.submitted_values,saved!.submitted_values);
    await assert.rejects(review([{field_id:'required',value:'real answer'}]),{status:409});
  } finally{f.db.close();}
});

test('selected item links never expose unselected or unrelated project information',async()=>{
  const f=await fixture();
  try {
    await f.raw("INSERT INTO project_workflow_stages(id,workspace_id,project_id,label,status) VALUES('stage','wa','pa','Planning','active')");
    await f.raw("INSERT INTO sessions(id,workspace_id,project_id,title,date,notes,google_calendar_event_id) VALUES('session','wa','pa','Shoot','2026-12-25','secret session note','private event')");
    await f.raw("INSERT INTO deliverables(id,workspace_id,project_id,label,notes) VALUES('deliverable','wa','pa','Album','private notes')");
    for(const [file,workspace,project,deliverable,visible,url] of [['visible','wa','pa','deliverable',1,'https://example.test/raw'],['private','wa','pa','deliverable',0,'https://example.test/private'],['general','wa','pa',null,1,'https://example.test/general'],['foreign-file','wb','pb',null,1,'https://example.test/foreign']] as const) {
      await f.raw("INSERT INTO file_references(id,workspace_id,project_id,deliverable_id,provider,display_name,url_or_path,is_client_visible,notes) VALUES(?,?,?,?,?,?,?,?,?)",file,workspace,project,deliverable,'external_url',file,url,visible,'hidden note');
    }
    await f.raw("INSERT INTO file_references(id,workspace_id,project_id,provider,display_name,url_or_path,is_client_visible) VALUES('unsafe','wa','pa','external_url','Unsafe','javascript:void(0)',1)");
    await f.raw("INSERT INTO file_references(id,workspace_id,project_id,provider,display_name,url_or_path,is_client_visible) VALUES('storage','wa','pa','app_storage','Storage only','raw/private.jpg',1)");
    await assert.rejects(f.statusLink([]),{status:400});
    await assert.rejects(f.call('generate_project_status_share_link',f.owner,{p_project_id:'pa'}),{status:400});
    await assert.rejects(f.call('generate_project_status_share_link',f.other,{p_project_id:'pa',p_items:[{kind:'file',id:'visible'}],p_expires_in_days:7}),{status:403});
    await assert.rejects(f.call('generate_project_status_share_link',f.anonymous,{p_project_id:'pa',p_items:[{kind:'file',id:'visible'}],p_expires_in_days:7}),{status:401});
    for(const bad of ['private','foreign-file','missing','unsafe','storage']) await assert.rejects(f.statusLink([{kind:'file',id:bad}]),{status:400});
    await assert.rejects(f.statusLink([{kind:'file',id:'visible'}],2),{status:400});
    const link=await f.statusLink([{kind:'file',id:'visible'}]);
    const view=await f.call('get_public_project_status',f.anonymous,{p_token:link.raw_token}) as {items:Array<Record<string,unknown>>};
    assert.deepEqual(view,{items:[{kind:'file',id:'visible',label:'visible',href:'https://example.test/raw'}]});
    for(const word of ['Project wa','Client wa','Album','Planning','Shoot','private notes','private event','secret session note','hidden note','foreign-file','private@example.test','general','token_hash']) assert.equal(JSON.stringify(view).includes(word),false,word);
    assert.ok(link.expires_at);
    const second=await f.statusLink([{kind:'stage',id:'stage'},{kind:'deliverable',id:'deliverable'},{kind:'session',id:'session'}],null);
    assert.notEqual(second.link_id,link.link_id);
    assert.equal(second.expires_at,null);
    const selected=await f.call('get_public_project_status',f.anonymous,{p_token:second.raw_token}) as {items:Array<{id:string}>};
    assert.deepEqual(selected.items.map(x=>x.id),['stage','deliverable','session']);
    const list=await f.call('list_project_status_share_links',f.owner,{p_project_id:'pa'}) as Array<{link_id:string;raw_token?:string}>;
    assert.equal(list.length,2);
    assert.equal(list.every(x=>x.raw_token===undefined),true);
    await assert.rejects(f.call('list_project_status_share_links',f.other,{p_project_id:'pa'}),{status:403});
    await assert.rejects(f.call('list_project_status_share_links',f.anonymous,{p_project_id:'pa'}),{status:401});
    const rotated=await f.statusLink([{kind:'file',id:'visible'}],1,link.link_id);
    assert.notEqual(rotated.link_id,link.link_id);
    await assert.rejects(f.call('get_public_project_status',f.anonymous,{p_token:link.raw_token}),{status:404});
    assert.ok(await f.call('get_public_project_status',f.anonymous,{p_token:second.raw_token}));
    await assert.rejects(f.call('get_public_brief_intake',f.anonymous,{p_token:rotated.raw_token}),{status:404});
    await f.raw("UPDATE file_references SET is_client_visible=0 WHERE id='visible'");
    await assert.rejects(f.call('get_public_project_status',f.anonymous,{p_token:rotated.raw_token}),{status:404});
    await f.raw("UPDATE public_share_links SET expires_at='2000-01-01T00:00:00.000Z' WHERE id=?",second.link_id);
    await assert.rejects(f.call('get_public_project_status',f.anonymous,{p_token:second.raw_token}),{status:404});
    await f.call('revoke_project_share_link',f.owner,{p_link_id:second.link_id});
    await assert.rejects(f.call('get_public_project_status',f.anonymous,{p_token:second.raw_token}),{status:404});
  } finally{f.db.close();}
});

test('template clones sections and fields atomically and preserves tenant boundary',async()=>{
  const f=await fixture();
  try {
    await f.raw("INSERT INTO brief_templates(id,workspace_id,name) VALUES('template-a','wa','Template A'),('template-b','wb','Template B')");
    await f.raw("INSERT INTO brief_template_sections(id,brief_template_id,label) VALUES('ts','template-a','Cloned')");
    await f.raw("INSERT INTO brief_template_fields(id,section_id,field_type,label,default_value,visibility) VALUES('tf','ts','short_text','Question','\"default\"','client_can_fill')");
    await assert.rejects(f.call('apply_brief_template',f.owner,{p_brief_id:f.brief,p_template_id:'template-b'}),{status:404});
    await assert.rejects(f.call('apply_brief_template',f.other,{p_brief_id:f.brief,p_template_id:'template-a'}),{status:403});
    assert.deepEqual(await f.call('apply_brief_template',f.owner,{p_brief_id:f.brief,p_template_id:'template-a'}),{success:true,sections_cloned:1,fields_cloned:1});
    const field=await f.db.prepare("SELECT f.id,f.value,s.brief_id FROM brief_fields f JOIN brief_sections s ON s.id=f.section_id WHERE s.label='Cloned'").first<{id:string;value:string;brief_id:string}>();
    assert.equal(field?.value,'"default"');
    assert.equal(field?.brief_id,f.brief);
    assert.notEqual(field?.id,'tf');
  } finally{f.db.close();}
});

test('same-workspace foreign brief and concurrent review cannot mutate canonical data',async()=>{
  const f=await fixture();
  try {
    await f.raw("INSERT INTO projects(id,workspace_id,client_id,title) VALUES('same-tenant','wa','ca','Another project')");
    const sibling=(await f.db.prepare("SELECT id FROM briefs WHERE project_id='same-tenant'").first<{id:string}>())!.id;
    await f.raw("INSERT INTO brief_sections(id,brief_id,label) VALUES('sibling',?,'Sibling')",sibling);
    await f.raw("INSERT INTO brief_fields(id,section_id,field_type,label,visibility,value) VALUES('sibling-field','sibling','short_text','Sibling','client_can_fill','\"original\"')");
    const link=await f.briefLink();
    await assert.rejects(f.call('submit_public_brief',f.anonymous,{p_token:link.raw_token,p_answers:{required:'valid','sibling-field':'attack'}}),{status:400});
    const sub=await f.call('submit_public_brief',f.anonymous,{p_token:link.raw_token,p_answers:{required:false,optional:0}}) as {submission_id:string};
    const review=(p_accepted_fields:unknown)=>f.call('apply_brief_submission_review',f.owner,{p_submission_id:sub.submission_id,p_accepted_fields});
    await assert.rejects(review([{field_id:'sibling-field',value:'attack'}]),{status:400});
    const outcomes=await Promise.allSettled([review([{field_id:'required',value:false}]),review([{field_id:'required',value:false}])]);
    assert.equal(outcomes.filter(o=>o.status==='fulfilled').length,1);
    assert.equal(outcomes.filter(o=>o.status==='rejected').length,1);
    assert.equal((await f.db.prepare("SELECT value FROM brief_fields WHERE id='required'").first<{value:string}>())?.value,'false');
    assert.equal((await f.db.prepare("SELECT value FROM brief_fields WHERE id='sibling-field'").first<{value:string}>())?.value,'"original"');
    assert.equal((await f.db.prepare('SELECT count(*) AS count FROM brief_submission_reviews').first<{count:number}>())?.count,2);
  } finally{f.db.close();}
});

test('save brief as template authorizes source before insertion and clones complete data atomically',async()=>{
  const f=await fixture();
  try {
    const save=(ctx:RpcContext,workspaceId:string,briefId:string)=>f.call('save_brief_as_template',ctx,{p_workspace_id:workspaceId,p_brief_id:briefId,p_name:'Saved template',p_description:'Saved from brief'});
    const count=async()=>Number((await f.db.prepare('SELECT count(*) AS count FROM brief_templates').first<{count:number}>())?.count);
    await assert.rejects(save(f.anonymous,'wa',f.brief),{status:401});
    await assert.rejects(save(f.other,'wa',f.brief),{status:403});
    await assert.rejects(save(f.owner,'wa',f.otherBrief),{status:404});
    await assert.rejects(save(f.owner,'wa','missing'),{status:404});
    assert.equal(await count(),0);
    await f.raw("CREATE TRIGGER fixture_insert_failure BEFORE INSERT ON brief_template_fields WHEN NEW.label='Mandatory' BEGIN SELECT RAISE(ABORT,'fixture child insert failed'); END");
    await assert.rejects(save(f.owner,'wa',f.brief),/fixture child insert failed/);
    for(const table of ['brief_templates','brief_template_sections','brief_template_fields']) {
      const row=await f.db.prepare('SELECT count(*) AS count FROM '+table).first<{count:number}>();
      assert.equal(row?.count,0,table+' must roll back');
    }
    await f.raw('DROP TRIGGER fixture_insert_failure');
    const saved=await save(f.owner,'wa',f.brief) as {id:string;workspace_id:string;name:string;description:string;is_active:boolean};
    assert.equal(saved.workspace_id,'wa');
    assert.equal(saved.name,'Saved template');
    assert.equal(saved.description,'Saved from brief');
    assert.equal(saved.is_active,true);
    assert.equal(await count(),1);
    const copied=await f.db.prepare(`SELECT f.label,f.default_value,f.visibility,f.is_required FROM brief_template_fields f
      JOIN brief_template_sections s ON s.id=f.section_id WHERE s.brief_template_id=? ORDER BY f.label`).bind(saved.id).all();
    const original=await f.db.prepare(`SELECT f.label,f.value AS default_value,f.visibility,f.is_required FROM brief_fields f
      JOIN brief_sections s ON s.id=f.section_id WHERE s.brief_id=? ORDER BY f.label`).bind(f.brief).all();
    assert.deepEqual(copied.results,original.results);
  } finally{f.db.close();}
});
