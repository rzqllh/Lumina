import { ApiError, assertWorkspaceMember, requireUser, type RpcContext, type RpcHandlers } from '../../db/context.ts';
import { safeWebUrl } from '../../../../src/lib/safe-url.ts';
// Keep the two public token purposes independent: one cannot authorize the other.
type Purpose = 'brief_intake' | 'status_page';
type Row = Record<string, unknown>;
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
const fillable = "'client_can_fill','client_must_fill'";
const viewable = "'client_can_view','client_can_fill','client_must_fill'";

function bad(message = 'Invalid request') { return new ApiError(400, 'INVALID_REQUEST', message); }
function missing() { return new ApiError(404, 'NOT_FOUND', 'Invalid, expired or revoked link, or resource not found'); }
function conflict(message: string) { return new ApiError(409, 'CONFLICT', message); }
function id(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 128) throw bad();
  return value;
}

function jsonValue(value: unknown, depth = 0): value is Json {
  if (depth > 24) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.length <= 1000 && value.every(v => jsonValue(v, depth + 1));
  if (typeof value !== 'object' || value === null || Object.getPrototypeOf(value) !== Object.prototype) return false;
  return Object.entries(value).length <= 1000 && Object.entries(value).every(([key, item]) =>
    !['__proto__', 'constructor', 'prototype'].includes(key) && jsonValue(item, depth + 1));
}
function jsonRecord(value: unknown): Record<string, Json> {
  if (!jsonValue(value) || value === null || typeof value !== 'object' || Array.isArray(value)
      || new TextEncoder().encode(JSON.stringify(value)).length > 64 * 1024) throw bad('Invalid or oversized answers');
  return value;
}
function parseJson(value: unknown): Json {
  return typeof value === 'string' ? JSON.parse(value) as Json : null;
}
function canonical(value: Json): string {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return JSON.stringify(Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])));
  }
  if (Array.isArray(value)) return JSON.stringify(value.map(canonical));
  return JSON.stringify(value);
}
function answered(value: Json | undefined): boolean {
  return value !== undefined && value !== null && !(typeof value === 'string' && !value.trim()) &&
    !(Array.isArray(value) && !value.length);
}
function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}
async function hashToken(value: unknown): Promise<string> {
  if (typeof value !== 'string' || !/^[a-f0-9]{32}$/.test(value)) throw missing();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function projectForMember(ctx: RpcContext, projectId: string) {
  requireUser(ctx);
  const project = await ctx.db.prepare('SELECT id,workspace_id FROM projects WHERE id=?').bind(projectId).first<{id:string;workspace_id:string}>();
  if (!project) throw missing();
  await assertWorkspaceMember(ctx, project.workspace_id);
  return project;
}

async function generateLink(ctx: RpcContext, args: Record<string, unknown>, purpose: Purpose) {
  const project = await projectForMember(ctx, id(args.p_project_id));
  const user = requireUser(ctx);
  const now = new Date().toISOString();
  const token = newToken();
  const hash = await hashToken(token);
  const linkId = crypto.randomUUID();
  const membership = 'EXISTS (SELECT 1 FROM workspace_members m WHERE m.workspace_id=? AND m.user_id=?)';
  // Expired-but-active links still occupy the partial unique index. Replacement and insertion are atomic.
  await ctx.db.batch([
    ctx.db.prepare(`UPDATE public_share_links SET is_active=0
      WHERE project_id=? AND workspace_id=? AND purpose=? AND is_active=1 AND expires_at IS NOT NULL AND expires_at<=?
      AND ${membership}`).bind(project.id, project.workspace_id, purpose, now, project.workspace_id, user),
    ctx.db.prepare(`INSERT INTO public_share_links(id,workspace_id,project_id,token_hash,purpose,is_active,expires_at,created_at)
      SELECT ?,p.workspace_id,p.id,?,?,1,NULL,? FROM projects p WHERE p.id=? AND p.workspace_id=?
      AND ${membership} AND NOT EXISTS (SELECT 1 FROM public_share_links l WHERE l.project_id=p.id AND l.purpose=? AND l.is_active=1)`)
      .bind(linkId,hash,purpose,now,project.id,project.workspace_id,project.workspace_id,user,purpose),
  ]);
  const link = await ctx.db.prepare(`SELECT id,expires_at FROM public_share_links WHERE project_id=? AND workspace_id=? AND purpose=? AND is_active=1
    AND (expires_at IS NULL OR expires_at>?) AND ${membership}`).bind(project.id,project.workspace_id,purpose,now,project.workspace_id,user)
    .first<{id:string;expires_at:string|null}>();
  if (!link) throw conflict('Share link changed; retry');
  return { link_id:link.id, ...(link.id===linkId ? {raw_token:token} : {}), is_existing:link.id!==linkId, expires_at:link.expires_at };
}

async function revokeLink(ctx: RpcContext, args: Record<string, unknown>) {
  const user = requireUser(ctx);
  const linkId = id(args.p_link_id);
  const link = await ctx.db.prepare('SELECT workspace_id FROM public_share_links WHERE id=?').bind(linkId).first<{workspace_id:string}>();
  if (!link) throw missing();
  await assertWorkspaceMember(ctx,link.workspace_id);
  const now = new Date().toISOString();
  const result = await ctx.db.prepare(`UPDATE public_share_links SET is_active=0,revoked_at=?
    WHERE id=? AND workspace_id=? AND EXISTS(SELECT 1 FROM workspace_members WHERE workspace_id=? AND user_id=?)`)
    .bind(now,linkId,link.workspace_id,link.workspace_id,user).run();
  if (!result.meta?.changes) throw conflict('Share link changed; retry');
  return {success:true,revoked_at:now};
}

const scope = `WITH authorized AS (
  SELECT p.id AS project_id,p.workspace_id,p.client_id,p.title,p.project_number,p.status,p.currency,c.display_name
  FROM public_share_links l JOIN projects p ON p.id=l.project_id AND p.workspace_id=l.workspace_id
  JOIN clients c ON c.id=p.client_id AND c.workspace_id=p.workspace_id
  WHERE l.token_hash=? AND l.purpose=? AND l.is_active=1 AND (l.expires_at IS NULL OR l.expires_at>?)
)`;
async function publicBrief(ctx: RpcContext, args: Record<string, unknown>) {
  const hash = await hashToken(args.p_token);
  const now = new Date().toISOString();
  const query = (sql:string) => ctx.db.prepare(scope+sql).bind(hash,'brief_intake',now);
  const results = await ctx.db.batch<Row>([
    query(' SELECT a.title AS project_title,a.display_name AS client_name,b.title AS brief_title FROM authorized a JOIN briefs b ON b.project_id=a.project_id AND b.workspace_id=a.workspace_id'),
    query(` SELECT s.id,s.label,s.instruction_text,s.position FROM authorized a JOIN briefs b ON b.project_id=a.project_id AND b.workspace_id=a.workspace_id JOIN brief_sections s ON s.brief_id=b.id WHERE EXISTS(SELECT 1 FROM brief_fields f WHERE f.section_id=s.id AND f.visibility IN (${viewable})) ORDER BY s.position,s.created_at,s.id`),
    query(` SELECT f.id,f.section_id,f.field_type,f.label,f.helper_text,f.is_required,f.visibility,f.value,f.position FROM authorized a JOIN briefs b ON b.project_id=a.project_id AND b.workspace_id=a.workspace_id JOIN brief_sections s ON s.brief_id=b.id JOIN brief_fields f ON f.section_id=s.id WHERE f.visibility IN (${viewable}) ORDER BY f.position,f.created_at,f.id`),
  ]);
  const data = results[0].results[0];
  if (!data) throw missing();
  const bySection = new Map<unknown,Row[]>();
  for (const field of results[2].results) {
    const {section_id,...publicField} = field;
    const list = bySection.get(section_id) ?? [];
    list.push({...publicField,is_required:Boolean(field.is_required),value:parseJson(field.value)});
    bySection.set(section_id,list);
  }
  return {...data, sections:results[1].results.map(section=>({...section,fields:bySection.get(section.id)??[]}))};
}

type ShareKind = 'file' | 'stage' | 'session' | 'deliverable';
type ShareItem = { kind: ShareKind; id: string };
function selection(value: unknown): ShareItem[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100) throw bad('Select 1 to 100 items');
  const items = value.map(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).length !== 2
        || !['file','stage','session','deliverable'].includes(item.kind)) throw bad('Invalid share item');
    return {kind: item.kind as ShareKind,id:id(item.id)};
  });
  if (new Set(items.map(item=>item.kind+':'+item.id)).size !== items.length) throw bad('Select each item only once');
  return items;
}

async function generateSelectedShare(ctx:RpcContext,args:Record<string,unknown>) {
  const project=await projectForMember(ctx,id(args.p_project_id));
  const user=requireUser(ctx);
  const items=selection(args.p_items);
  const expiresInDays=args.p_expires_in_days;
  if (expiresInDays !== null && expiresInDays !== 1 && expiresInDays !== 7 && expiresInDays !== 30) throw bad('Choose a valid expiry');
  const replace=args.p_replace_link_id === undefined || args.p_replace_link_id === null ? null : id(args.p_replace_link_id);
  const inventory=JSON.stringify(items), now=new Date().toISOString();
  const expires=expiresInDays===null ? null : new Date(Date.now()+expiresInDays*86400000).toISOString();
  const files=await ctx.db.prepare(`SELECT f.id,f.url_or_path FROM file_references f JOIN json_each(?) selected ON
    json_extract(selected.value,'$.kind')='file' AND json_extract(selected.value,'$.id')=f.id
    WHERE f.project_id=? AND f.workspace_id=? AND f.is_client_visible=1 AND f.provider IN ('google_drive','external_url')`)
    .bind(inventory,project.id,project.workspace_id).all<{id:string;url_or_path:string}>();
  if(files.results.length!==items.filter(item=>item.kind==='file').length || files.results.some(file=>!safeWebUrl(file.url_or_path))) throw bad('Select available shareable files');
  const token=newToken(), hash=await hashToken(token), linkId=crypto.randomUUID();
  const result=await ctx.db.batch([
    ctx.db.prepare(`INSERT INTO public_share_links(id,workspace_id,project_id,token_hash,purpose,is_active,selection_json,expires_at,created_at)
      SELECT ?,p.workspace_id,p.id,?,'status_page',1,?,?,? FROM projects p WHERE p.id=? AND p.workspace_id=?
      AND EXISTS(SELECT 1 FROM workspace_members m WHERE m.workspace_id=p.workspace_id AND m.user_id=?)
      AND NOT EXISTS(SELECT 1 FROM json_each(?) i WHERE NOT (
        (json_extract(i.value,'$.kind')='file' AND EXISTS(SELECT 1 FROM file_references f WHERE f.id=json_extract(i.value,'$.id') AND f.project_id=p.id AND f.workspace_id=p.workspace_id AND f.is_client_visible=1 AND f.provider IN ('google_drive','external_url')))
        OR (json_extract(i.value,'$.kind')='stage' AND EXISTS(SELECT 1 FROM project_workflow_stages s WHERE s.id=json_extract(i.value,'$.id') AND s.project_id=p.id AND s.workspace_id=p.workspace_id))
        OR (json_extract(i.value,'$.kind')='session' AND EXISTS(SELECT 1 FROM sessions s WHERE s.id=json_extract(i.value,'$.id') AND s.project_id=p.id AND s.workspace_id=p.workspace_id))
        OR (json_extract(i.value,'$.kind')='deliverable' AND EXISTS(SELECT 1 FROM deliverables d WHERE d.id=json_extract(i.value,'$.id') AND d.project_id=p.id AND d.workspace_id=p.workspace_id))
      ))
      AND (? IS NULL OR EXISTS(SELECT 1 FROM public_share_links l WHERE l.id=? AND l.project_id=p.id AND l.workspace_id=p.workspace_id AND l.purpose='status_page' AND l.is_active=1 AND (l.expires_at IS NULL OR l.expires_at>?)))`)
      .bind(linkId,hash,inventory,expires,now,project.id,project.workspace_id,user,inventory,replace,replace,now),
    ctx.db.prepare(`UPDATE public_share_links SET is_active=0,revoked_at=? WHERE id=? AND project_id=? AND workspace_id=? AND purpose='status_page' AND is_active=1
       AND EXISTS(SELECT 1 FROM public_share_links new_link WHERE new_link.id=?)`)
      .bind(now,replace,project.id,project.workspace_id,linkId),
  ]);
  if(!result[0].meta?.changes) throw bad('Selected items or link no longer available');
  return {link_id:linkId,raw_token:token,is_existing:false,expires_at:expires};
}

async function listSelectedShares(ctx:RpcContext,args:Record<string,unknown>) {
  const project=await projectForMember(ctx,id(args.p_project_id));
  const rows=await ctx.db.prepare(`SELECT id AS link_id,created_at,expires_at,selection_json FROM public_share_links
    WHERE project_id=? AND workspace_id=? AND purpose='status_page' AND is_active=1 AND selection_json IS NOT NULL
    AND (expires_at IS NULL OR expires_at>?) AND EXISTS(SELECT 1 FROM workspace_members m WHERE m.workspace_id=? AND m.user_id=?)
    ORDER BY created_at DESC,id`).bind(project.id,project.workspace_id,new Date().toISOString(),project.workspace_id,requireUser(ctx))
    .all<{link_id:string;created_at:string;expires_at:string|null;selection_json:string}>();
  return rows.results.map(({selection_json,...link})=>({...link,items:selection(JSON.parse(selection_json))}));
}

async function publicStatus(ctx: RpcContext, args: Record<string, unknown>) {
  const hash=await hashToken(args.p_token),now=new Date().toISOString();
  const rows=await ctx.db.prepare(`WITH selected AS (
    SELECT l.project_id,l.workspace_id,CAST(i.key AS INTEGER) AS position,json_extract(i.value,'$.kind') AS kind,json_extract(i.value,'$.id') AS item_id
    FROM public_share_links l JOIN projects p ON p.id=l.project_id AND p.workspace_id=l.workspace_id JOIN json_each(l.selection_json) i
    WHERE l.token_hash=? AND l.purpose='status_page' AND l.is_active=1 AND (l.expires_at IS NULL OR l.expires_at>?)
  )
  SELECT i.position,i.kind,f.id,f.display_name AS label,NULL AS status,NULL AS date,NULL AS start_time,NULL AS end_time,NULL AS deadline,f.url_or_path AS href
    FROM selected i JOIN file_references f ON f.id=i.item_id AND f.project_id=i.project_id AND f.workspace_id=i.workspace_id
    WHERE i.kind='file' AND f.is_client_visible=1 AND f.provider IN ('google_drive','external_url')
  UNION ALL SELECT i.position,i.kind,s.id,s.label,s.status,NULL,NULL,NULL,NULL,NULL
    FROM selected i JOIN project_workflow_stages s ON s.id=i.item_id AND s.project_id=i.project_id AND s.workspace_id=i.workspace_id WHERE i.kind='stage'
  UNION ALL SELECT i.position,i.kind,s.id,s.title,s.status,s.date,s.start_time,s.end_time,NULL,NULL
    FROM selected i JOIN sessions s ON s.id=i.item_id AND s.project_id=i.project_id AND s.workspace_id=i.workspace_id WHERE i.kind='session'
  UNION ALL SELECT i.position,i.kind,d.id,d.label,d.status,NULL,NULL,NULL,d.deadline,NULL
    FROM selected i JOIN deliverables d ON d.id=i.item_id AND d.project_id=i.project_id AND d.workspace_id=i.workspace_id WHERE i.kind='deliverable'
  ORDER BY position`).bind(hash,now).all<Row>();
  const items=rows.results.flatMap<Row>(row=>{
    const item={kind:row.kind,id:row.id,label:row.label};
    if(row.kind==='file') {
      const href=safeWebUrl(row.href);
      return href?[{...item,href}]:[];
    }
    if(row.kind==='session') return [{...item,status:row.status,date:row.date,start_time:row.start_time,end_time:row.end_time}];
    if(row.kind==='deliverable') return [{...item,status:row.status,deadline:row.deadline}];
    return [{...item,status:row.status}];
  });
  if(!items.length) throw missing();
  return {items};
}

async function submitBrief(ctx: RpcContext, args: Record<string,unknown>) {
  const hash = await hashToken(args.p_token);
  const supplied = jsonRecord(args.p_answers);
  const now = new Date().toISOString();
  const query = (sql:string) => ctx.db.prepare(scope+sql).bind(hash,'brief_intake',now);
  const results = await ctx.db.batch<Row>([
    query(' SELECT b.id FROM authorized a JOIN briefs b ON b.project_id=a.project_id AND b.workspace_id=a.workspace_id'),
    query(` SELECT f.id,f.visibility,f.value,f.is_required FROM authorized a JOIN briefs b ON b.project_id=a.project_id AND b.workspace_id=a.workspace_id JOIN brief_sections s ON s.brief_id=b.id JOIN brief_fields f ON f.section_id=s.id WHERE f.visibility IN (${viewable})`),
  ]);
  const brief = results[0].results[0];
  if (!brief) throw missing();
  const fields = new Map(results[1].results.map(f=>[f.id,f]));
  const answers:Record<string,Json> = {};
  for (const [fieldId,value] of Object.entries(supplied)) {
    const field = fields.get(fieldId);
    if (!field) throw bad('Questionnaire fields changed; refresh and retry');
    // Older clients send all defaults, including view-only fields. Accept unchanged defaults but never store them as answers.
    if (field.visibility==='client_can_view') {
      if (canonical(value)!==canonical(parseJson(field.value))) throw bad('Read-only field cannot be changed');
    } else answers[fieldId]=value;
  }
  for (const field of fields.values()) {
    if (field.visibility!=='client_can_view' && (field.is_required || field.visibility==='client_must_fill') && !answered(answers[String(field.id)])) {
      throw bad('Complete all required questions');
    }
  }
  const submissionId = crypto.randomUUID();
  const submitted = JSON.stringify(answers);
  // Recheck capability, field ownership, visibility and required answers in the same write statement.
  const result = await ctx.db.prepare(scope+` INSERT INTO brief_submissions(id,brief_id,submitted_values,submitted_at,review_status)
    SELECT ?,b.id,?,?,'pending' FROM authorized a JOIN briefs b ON b.project_id=a.project_id AND b.workspace_id=a.workspace_id WHERE b.id=?
    AND NOT EXISTS(SELECT 1 FROM json_each(?) ans WHERE NOT EXISTS(SELECT 1 FROM brief_fields f JOIN brief_sections s ON s.id=f.section_id WHERE f.id=ans.key AND s.brief_id=b.id AND f.visibility IN (${fillable})))
    AND NOT EXISTS(SELECT 1 FROM brief_fields f JOIN brief_sections s ON s.id=f.section_id WHERE s.brief_id=b.id AND f.visibility IN (${fillable})
      AND (f.is_required=1 OR f.visibility='client_must_fill') AND NOT EXISTS(SELECT 1 FROM json_each(?) ans WHERE ans.key=f.id AND ans.type<>'null'
      AND (ans.type<>'text' OR length(trim(ans.value))>0) AND (ans.type<>'array' OR json_array_length(ans.value)>0)))`)
    .bind(hash,'brief_intake',now,submissionId,submitted,now,String(brief.id),submitted,submitted).run();
  if (!result.meta?.changes) throw conflict('Questionnaire or share link changed; refresh and retry');
  return {success:true,submission_id:submissionId,submitted_at:now};
}

async function reviewBrief(ctx:RpcContext,args:Record<string,unknown>) {
  const user=requireUser(ctx);
  const submissionId=id(args.p_submission_id);
  if (!Array.isArray(args.p_accepted_fields) || args.p_accepted_fields.length>1000 || !jsonValue(args.p_accepted_fields)
    || new TextEncoder().encode(JSON.stringify(args.p_accepted_fields)).length > 128 * 1024) throw bad();
  const sub=await ctx.db.prepare(`SELECT s.brief_id,s.submitted_values,s.review_status,b.workspace_id FROM brief_submissions s JOIN briefs b ON b.id=s.brief_id WHERE s.id=?`)
    .bind(submissionId).first<{brief_id:string;submitted_values:string;review_status:string;workspace_id:string}>();
  if (!sub) throw missing();
  await assertWorkspaceMember(ctx,sub.workspace_id);
  if (sub.review_status!=='pending') throw conflict('Submission already reviewed');
  const submitted=jsonRecord(parseJson(sub.submitted_values));
  const current=await ctx.db.prepare(`SELECT f.id FROM brief_fields f JOIN brief_sections s ON s.id=f.section_id WHERE s.brief_id=? AND f.visibility IN (${fillable})`)
    .bind(sub.brief_id).all<{id:string}>();
  const available=new Set(current.results.map(row=>row.id));
  const accepted=new Map<string,string>();
  for (const answer of args.p_accepted_fields) {
    if (!answer || typeof answer!=='object' || Array.isArray(answer)) throw bad();
    const fieldId=id(answer.field_id);
    if (!available.has(fieldId) || !Object.hasOwn(submitted,fieldId) || !jsonValue(answer.value) || accepted.has(fieldId)
      || canonical(answer.value)!==canonical(submitted[fieldId])) throw bad('Accepted answer must match the submitted field and value');
    accepted.set(fieldId,JSON.stringify(submitted[fieldId]));
  }
  const decisions=JSON.stringify(Object.keys(submitted).filter(key=>available.has(key)).map(field_id=>({
    id:crypto.randomUUID(),field_id,decision:accepted.has(field_id)?'accepted':'rejected',value:accepted.get(field_id)??null
  })));
  const now=new Date().toISOString();
  // The same guard covers every batch statement, so stale/cross-brief/replayed reviews mutate nothing.
  const guard=`EXISTS(SELECT 1 FROM brief_submissions sub JOIN briefs b ON b.id=sub.brief_id WHERE sub.id=? AND sub.brief_id=? AND sub.review_status='pending' AND sub.submitted_values=?
    AND b.workspace_id=? AND EXISTS(SELECT 1 FROM workspace_members m WHERE m.workspace_id=b.workspace_id AND m.user_id=?)
    AND NOT EXISTS(SELECT 1 FROM json_each(?) d WHERE NOT EXISTS(SELECT 1 FROM brief_fields f JOIN brief_sections s ON s.id=f.section_id WHERE f.id=json_extract(d.value,'$.field_id') AND s.brief_id=b.id AND f.visibility IN (${fillable}))))`;
  const parameters=[submissionId,sub.brief_id,sub.submitted_values,sub.workspace_id,user,decisions];
  const result=await ctx.db.batch([
    ctx.db.prepare(`UPDATE brief_fields SET value=(SELECT json_extract(d.value,'$.value') FROM json_each(?) d WHERE json_extract(d.value,'$.field_id')=brief_fields.id),updated_at=?
      WHERE id IN(SELECT json_extract(d.value,'$.field_id') FROM json_each(?) d WHERE json_extract(d.value,'$.decision')='accepted') AND ${guard}`)
      .bind(decisions,now,decisions,...parameters),
    ctx.db.prepare(`INSERT INTO brief_submission_reviews(id,submission_id,field_id,decision,decided_at)
      SELECT json_extract(d.value,'$.id'),?,json_extract(d.value,'$.field_id'),json_extract(d.value,'$.decision'),? FROM json_each(?) d WHERE ${guard}
      ON CONFLICT(submission_id,field_id) DO UPDATE SET decision=excluded.decision,decided_at=excluded.decided_at`)
      .bind(submissionId,now,decisions,...parameters),
    ctx.db.prepare(`UPDATE brief_submissions SET review_status='reviewed',reviewed_at=? WHERE id=? AND ${guard}`)
      .bind(now,submissionId,...parameters),
  ]);
  if (!result[2].meta?.changes) throw conflict('Submission changed; refresh and retry');
  return {success:true,fields_applied:accepted.size};
}

async function applyTemplate(ctx:RpcContext,args:Record<string,unknown>) {
  const user=requireUser(ctx);
  const briefId=id(args.p_brief_id), templateId=id(args.p_template_id);
  const brief=await ctx.db.prepare('SELECT workspace_id FROM briefs WHERE id=?').bind(briefId).first<{workspace_id:string}>();
  if (!brief) throw missing();
  await assertWorkspaceMember(ctx,brief.workspace_id);
  const template=await ctx.db.prepare('SELECT id FROM brief_templates WHERE id=? AND workspace_id=?').bind(templateId,brief.workspace_id).first();
  if (!template) throw missing();
  const sections=await ctx.db.prepare('SELECT id FROM brief_template_sections WHERE brief_template_id=? ORDER BY position,created_at,id').bind(templateId).all<{id:string}>();
  const mapping=JSON.stringify(sections.results.map(section=>({source:section.id,destination:crypto.randomUUID()})));
  const now=new Date().toISOString();
  const guard=`EXISTS(SELECT 1 FROM briefs b JOIN brief_templates t ON t.workspace_id=b.workspace_id WHERE b.id=? AND t.id=? AND b.workspace_id=? AND EXISTS(SELECT 1 FROM workspace_members m WHERE m.workspace_id=b.workspace_id AND m.user_id=?)
    AND (SELECT COUNT(*) FROM brief_template_sections WHERE brief_template_id=t.id)=json_array_length(?)
    AND NOT EXISTS(SELECT 1 FROM json_each(?) m WHERE NOT EXISTS(SELECT 1 FROM brief_template_sections s WHERE s.id=json_extract(m.value,'$.source') AND s.brief_template_id=t.id)))`;
  const parameters=[briefId,templateId,brief.workspace_id,user,mapping,mapping];
  const results=await ctx.db.batch([
    ctx.db.prepare(`UPDATE briefs SET source_template_id=?,updated_at=? WHERE id=? AND ${guard}`).bind(templateId,now,briefId,...parameters),
    ctx.db.prepare(`INSERT INTO brief_sections(id,brief_id,label,instruction_text,position,created_at)
      SELECT json_extract(m.value,'$.destination'),?,s.label,s.instruction_text,s.position,? FROM brief_template_sections s JOIN json_each(?) m ON s.id=json_extract(m.value,'$.source')
      WHERE s.brief_template_id=? AND ${guard}`).bind(briefId,now,mapping,templateId,...parameters),
    ctx.db.prepare(`INSERT INTO brief_fields(section_id,field_type,label,helper_text,is_required,visibility,value,position,created_at,updated_at)
      SELECT json_extract(m.value,'$.destination'),f.field_type,f.label,f.helper_text,f.is_required,f.visibility,f.default_value,f.position,?,?
      FROM brief_template_fields f JOIN brief_template_sections s ON s.id=f.section_id JOIN json_each(?) m ON s.id=json_extract(m.value,'$.source')
      WHERE s.brief_template_id=? AND ${guard}`).bind(now,now,mapping,templateId,...parameters),
  ]);
  if (!results[0].meta?.changes) throw conflict('Brief or template changed; retry');
  return {success:true,sections_cloned:results[1].meta?.changes,fields_cloned:results[2].meta?.changes};
}

async function saveBriefAsTemplate(ctx:RpcContext,args:Record<string,unknown>) {
  const user=requireUser(ctx);
  const workspaceId=id(args.p_workspace_id),briefId=id(args.p_brief_id);
  if(typeof args.p_name!=='string' || args.p_name.trim().length<2 || args.p_name.length>100) throw bad('Enter a valid template name');
  if(args.p_description!==undefined && args.p_description!==null && (typeof args.p_description!=='string'||args.p_description.length>300)) throw bad('Enter a valid description');
  const name=args.p_name.trim(),description=typeof args.p_description==='string'&&args.p_description.trim()?args.p_description:null;
  await assertWorkspaceMember(ctx,workspaceId);
  const brief=await ctx.db.prepare('SELECT id FROM briefs WHERE id=? AND workspace_id=?').bind(briefId,workspaceId).first();
  if(!brief) throw missing();
  const sections=await ctx.db.prepare('SELECT id FROM brief_sections WHERE brief_id=? ORDER BY position,created_at,id').bind(briefId).all<{id:string}>();
  const mapping=JSON.stringify(sections.results.map(s=>({source:s.id,destination:crypto.randomUUID()})));
  const templateId=crypto.randomUUID(),now=new Date().toISOString();
  // The header is authorized and the entire source section inventory is rechecked in the write transaction.
  // A child statement failure rolls back the header as well as all earlier children.
  const guard=`EXISTS(SELECT 1 FROM briefs b WHERE b.id=? AND b.workspace_id=? AND EXISTS(SELECT 1 FROM workspace_members m WHERE m.workspace_id=b.workspace_id AND m.user_id=?)
    AND (SELECT COUNT(*) FROM brief_sections WHERE brief_id=b.id)=json_array_length(?)
    AND NOT EXISTS(SELECT 1 FROM json_each(?) m WHERE NOT EXISTS(SELECT 1 FROM brief_sections s WHERE s.id=json_extract(m.value,'$.source') AND s.brief_id=b.id)))`;
  const parameters=[briefId,workspaceId,user,mapping,mapping];
  const results=await ctx.db.batch<Row>([
    ctx.db.prepare(`INSERT INTO brief_templates(id,workspace_id,name,description,is_active,created_at,updated_at)
      SELECT ?,?,?,?,1,?,? WHERE ${guard}`).bind(templateId,workspaceId,name,description,now,now,...parameters),
    ctx.db.prepare(`INSERT INTO brief_template_sections(id,brief_template_id,label,instruction_text,position,created_at)
      SELECT json_extract(m.value,'$.destination'),t.id,s.label,s.instruction_text,s.position,?
      FROM brief_sections s JOIN json_each(?) m ON s.id=json_extract(m.value,'$.source') JOIN brief_templates t ON t.id=? AND t.workspace_id=?
      WHERE s.brief_id=? AND ${guard}`).bind(now,mapping,templateId,workspaceId,briefId,...parameters),
    ctx.db.prepare(`INSERT INTO brief_template_fields(section_id,field_type,label,helper_text,is_required,visibility,default_value,position,created_at)
      SELECT json_extract(m.value,'$.destination'),f.field_type,f.label,f.helper_text,f.is_required,f.visibility,f.value,f.position,?
      FROM brief_fields f JOIN brief_sections s ON s.id=f.section_id JOIN json_each(?) m ON s.id=json_extract(m.value,'$.source')
      JOIN brief_templates t ON t.id=? AND t.workspace_id=? WHERE s.brief_id=? AND ${guard}`).bind(now,mapping,templateId,workspaceId,briefId,...parameters),
    ctx.db.prepare('SELECT id,workspace_id,name,description,is_active,created_at,updated_at FROM brief_templates WHERE id=? AND workspace_id=?').bind(templateId,workspaceId),
  ]);
  const saved=results[3].results[0];
  if(!results[0].meta?.changes||!saved) throw conflict('Brief changed; refresh and retry');
  return {...saved,is_active:Boolean(saved.is_active)};
}

export const publicRpcHandlers:RpcHandlers={
  apply_brief_template:applyTemplate,
  save_brief_as_template:saveBriefAsTemplate,
  generate_brief_share_link:(ctx,args)=>generateLink(ctx,args,'brief_intake'),
  get_public_brief_intake:publicBrief,
  submit_public_brief:submitBrief,
  apply_brief_submission_review:reviewBrief,
  generate_project_status_share_link:generateSelectedShare,
  list_project_status_share_links:listSelectedShares,
  revoke_project_share_link:revokeLink,
  get_public_project_status:publicStatus,
};
