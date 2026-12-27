import { ApiError, requireUser, type RpcContext, type RpcHandlers } from './context.ts';
import { tableColumns, type DomainTable } from './catalog.ts';
import type { D1PreparedStatement, SqlValue } from './d1.ts';

type Row = Record<string, unknown>;
/* Existing feature adapters consume variable relational projections. Keep this
 * compatibility boundary internal to the Worker; request/response shapes are
 * owned by the feature schemas and operations. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdapterResult = { data: any; error: ApiError | null };
type Filter = { column: string; op: 'eq' | 'neq' | 'in' | 'not-null'; value?: unknown };
type Order = { column: string; ascending: boolean; nullsFirst?: boolean };
type Parent = { foreign: string; table: DomainTable };
const parents: Partial<Record<DomainTable, Parent>> = {
  package_items: { foreign: 'package_id', table: 'packages' },
  workflow_template_stages: { foreign: 'workflow_template_id', table: 'workflow_templates' },
  brief_template_sections: { foreign: 'brief_template_id', table: 'brief_templates' },
  brief_template_fields: { foreign: 'section_id', table: 'brief_template_sections' },
  brief_sections: { foreign: 'brief_id', table: 'briefs' },
  brief_fields: { foreign: 'section_id', table: 'brief_sections' },
  brief_submissions: { foreign: 'brief_id', table: 'briefs' },
  brief_submission_reviews: { foreign: 'submission_id', table: 'brief_submissions' },
};
type Relation = { table: DomainTable; local: string; remote: string; many: boolean };
const relations: Partial<Record<DomainTable, Record<string, Relation>>> = {
  clients: { client_contacts: { table: 'client_contacts', local: 'id', remote: 'client_id', many: true } },
  projects: { clients: { table: 'clients', local: 'client_id', remote: 'id', many: false } },
  packages: { package_items: { table: 'package_items', local: 'id', remote: 'package_id', many: true } },
  package_items: { services: { table: 'services', local: 'service_id', remote: 'id', many: false } },
  workflow_templates: { workflow_template_stages: { table: 'workflow_template_stages', local: 'id', remote: 'workflow_template_id', many: true } },
  tasks: { project_workflow_stages: { table: 'project_workflow_stages', local: 'stage_id', remote: 'id', many: false }, projects: { table: 'projects', local: 'project_id', remote: 'id', many: false } },
  sessions: { projects: { table: 'projects', local: 'project_id', remote: 'id', many: false } },
  payments: { projects: { table: 'projects', local: 'project_id', remote: 'id', many: false } },
  expenses: { projects: { table: 'projects', local: 'project_id', remote: 'id', many: false } },
  deliverables: { revisions: { table: 'revisions', local: 'id', remote: 'deliverable_id', many: true }, projects: { table: 'projects', local: 'project_id', remote: 'id', many: false } },
  project_services: { projects: { table: 'projects', local: 'project_id', remote: 'id', many: false } },
  collaborator_engagements: { collaborators: { table: 'collaborators', local: 'collaborator_id', remote: 'id', many: false }, projects: { table: 'projects', local: 'project_id', remote: 'id', many: false } },
  briefs: { brief_sections: { table: 'brief_sections', local: 'id', remote: 'brief_id', many: true } },
  brief_sections: { brief_fields: { table: 'brief_fields', local: 'id', remote: 'section_id', many: true } },
  brief_templates: { brief_template_sections: { table: 'brief_template_sections', local: 'id', remote: 'brief_template_id', many: true } },
  brief_template_sections: { brief_template_fields: { table: 'brief_template_fields', local: 'id', remote: 'section_id', many: true } },
};
const booleanColumns = new Set(['is_archived', 'is_primary', 'is_active', 'is_required', 'is_client_visible']);
const jsonColumns = new Set(['value', 'default_value', 'submitted_values']);
const readonlyTables = new Set<DomainTable>(['brief_submissions']);
const invalid = (message = 'Invalid repository operation') => new ApiError(400, 'INVALID_REQUEST', message);
const denied = () => new ApiError(403, 'FORBIDDEN', 'Workspace access denied');
const missing = () => new ApiError(404, 'NOT_FOUND', 'Record not found');
const q = (name: string) => '"' + name + '"';
const cols = (table: DomainTable): readonly string[] => tableColumns[table];
function checkColumn(table: DomainTable, column: string) {
  if (!cols(table).includes(column)) throw invalid();
}
function checkTable(table: string): DomainTable {
  if (!Object.hasOwn(tableColumns, table)) throw invalid();
  return table as DomainTable;
}
function workspaceExpr(table: DomainTable, alias: string): string {
  if (cols(table).includes('workspace_id')) return alias + '.workspace_id';
  const parent = parents[table];
  if (!parent) throw invalid();
  // Alias is generated from the trusted relation graph, not from a request.
  const p = alias + '_parent';
  return '(SELECT ' + workspaceExpr(parent.table, p) + ' FROM ' + q(parent.table) + ' AS ' + p + ' WHERE ' + p + '.id = ' + alias + '.' + q(parent.foreign) + ')';
}
function scope(table: DomainTable, alias: string) {
  return 'EXISTS (SELECT 1 FROM workspace_members AS wm WHERE wm.workspace_id = ' + workspaceExpr(table, alias) + ' AND wm.user_id = ?)';
}
function scopeKey(table: DomainTable): string {
  return cols(table).includes('workspace_id') ? 'workspace_id' : parents[table]?.foreign ?? (()=>{throw invalid();})();
}
function scalar(value: unknown): SqlValue {
  if (value === null || typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  throw invalid();
}
function encode(column: string, value: unknown): SqlValue {
  if (jsonColumns.has(column) && value !== null) return JSON.stringify(value);
  return scalar(value);
}
function decode(row: Row): Row {
  const result = { ...row };
  for (const key of Object.keys(result)) {
    if (booleanColumns.has(key) && result[key] !== null) result[key] = result[key] === 1 || result[key] === true;
    if (jsonColumns.has(key) && typeof result[key] === 'string') result[key] = JSON.parse(result[key] as string);
  }
  return result;
}
type Select = { all: boolean; columns: string[]; children: { name: string; relation: Relation; select: Select }[] };
function parseSelect(table: DomainTable, text: string): Select {
  // The grammar is constrained to trusted server-side feature projections.
  const tokens = text.match(/[A-Za-z_][A-Za-z0-9_]*|[,*:()]/g) ?? [];
  if (tokens.join('') !== text.replace(/\s/g, '')) throw invalid();
  let index = 0;
  const parse = (t: DomainTable, nested: boolean): Select => {
    const s: Select = { all: false, columns: [], children: [] };
    while (index < tokens.length && tokens[index] !== ')') {
      const key = tokens[index++]!;
      if (key === '*') s.all = true;
      else {
        let rel = key;
        if (tokens[index] === ':') { index++; rel = tokens[index++]!; }
        if (tokens[index] === '(') {
          const relation = relations[t]?.[rel];
          if (!relation) throw invalid();
          index++;
          const child = parse(relation.table, true);
          s.children.push({ name: key, relation, select: child });
        } else {
          if (key !== rel) throw invalid();
          checkColumn(t, key);
          s.columns.push(key);
        }
      }
      if (tokens[index] === ',') index++;
      else if (index < tokens.length && tokens[index] !== ')') throw invalid();
    }
    if (nested) { if (tokens[index++] !== ')') throw invalid(); }
    if (!s.all && !s.columns.length && !s.children.length) throw invalid();
    return s;
  };
  const result = parse(table, false);
  if (index !== tokens.length) throw invalid();
  return result;
}

function where(table: DomainTable, user: string, filters: Filter[], alias = 't') {
  const clauses = [scope(table, alias)];
  const bindings: SqlValue[] = [user];
  for (const f of filters) {
    checkColumn(table, f.column);
    const c = alias + '.' + q(f.column);
    if (f.op === 'not-null') clauses.push(c + ' IS NOT NULL');
    else if (f.op === 'in') {
      if (!Array.isArray(f.value)) throw invalid();
      const list = f.value.map(scalar);
      clauses.push(c + ' IN (SELECT value FROM json_each(?))');
      bindings.push(JSON.stringify(list));
    } else if (f.value === null) clauses.push(c + (f.op === 'eq' ? ' IS NULL' : ' IS NOT NULL'));
    else { clauses.push(c + (f.op === 'eq' ? ' = ?' : ' != ?')); bindings.push(scalar(f.value)); }
  }
  return { sql: clauses.join(' AND '), bindings };
}
async function selectRows(ctx: RpcContext, table: DomainTable, filter: Filter[], order: Order[] = [], limit?: number | null) {
  const user = requireUser(ctx);
  const {sql, bindings}=where(table,user,filter);
  const ordering = order.map(o => {
    checkColumn(table,o.column);
    return 't.'+q(o.column)+(o.ascending?' ASC':' DESC')+(o.nullsFirst===undefined?'':o.nullsFirst?' NULLS FIRST':' NULLS LAST');
  });
  const cap = limit===null?'':' LIMIT '+(limit??1000);
  return (await ctx.db.prepare('SELECT t.* FROM '+q(table)+' AS t WHERE '+sql+(ordering.length?' ORDER BY '+ordering.join(', '):'')+cap).bind(...bindings).all<Row>()).results;
}
async function projectRows(ctx: RpcContext, rows: Row[], selection: Select): Promise<Row[]> {
  const result = rows.map(row => {
    const decoded = decode(row);
    return selection.all ? decoded : Object.fromEntries(selection.columns.map(column => [column, decoded[column]]));
  });
  // One bounded query per relationship, not one query per row.
  for (const child of selection.children) {
    const {relation}=child;
    const keys = [...new Set(rows.map(row=>row[relation.local]).filter(key=>key!==null&&key!==undefined))];
    const related = keys.length ? await selectRows(ctx, relation.table,[{column:relation.remote,op:'in',value:keys}],[],null) : [];
    const shaped = await projectRows(ctx,related,child.select);
    const groups = new Map<unknown,Row[]>();
    related.forEach((row,index)=>{const key=row[relation.remote];const list=groups.get(key)??[];list.push(shaped[index]!);groups.set(key,list);});
    rows.forEach((row,index)=>{const list=groups.get(row[relation.local])??[];result[index]![child.name]=relation.many?list:list[0]??null;});
  }
  return result;
}
function sanitize(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  // Database messages can contain SQL or private data. Never forward them.
  if (error instanceof Error && /constraint|cross.workspace|cross.parent|belongs to|force.closed|abort/i.test(error.message)) {
    return new ApiError(409, 'CONFLICT', 'Record violates a relationship or operational constraint');
  }
  return new ApiError(500, 'DATABASE_ERROR', 'Database request failed');
}

class QueryBuilder implements PromiseLike<AdapterResult> {
  private filters: Filter[] = [];
  private orders: Order[] = [];
  private cap?: number;
  private selection?: Select;
  private mutation?: {kind:'insert';rows:Row[]} | {kind:'update';values:Row} | {kind:'delete'};
  private cardinality: 'many'|'single'|'maybe'='many';
  constructor(private ctx:RpcContext,private table:DomainTable) {}
  select(text='*'){this.selection=parseSelect(this.table,text);return this;}
  eq(column:string,value:unknown){this.filters.push({column,op:'eq',value});return this;}
  neq(column:string,value:unknown){this.filters.push({column,op:'neq',value});return this;}
  in(column:string,value:unknown[]){this.filters.push({column,op:'in',value});return this;}
  not(column:string,operator:string,value:unknown){if(operator!=='is'||value!==null)throw invalid();this.filters.push({column,op:'not-null'});return this;}
  order(column:string,options:{ascending?:boolean;nullsFirst?:boolean}={}){this.orders.push({column,ascending:options.ascending??true,nullsFirst:options.nullsFirst});return this;}
  limit(count:number){if(!Number.isSafeInteger(count)||count<1||count>1000)throw invalid();this.cap=count;return this;}
  single(){this.cardinality='single';return this;}
  maybeSingle(){this.cardinality='maybe';return this;}
  insert(values:Row|Row[]){this.mutation={kind:'insert',rows:Array.isArray(values)?values:[values]};return this;}
  update(values:Row){this.mutation={kind:'update',values};return this;}
  delete(){this.mutation={kind:'delete'};return this;}
  private async execute():Promise<AdapterResult>{
    try{
      const user=requireUser(this.ctx);
      const table=this.table, selection=this.selection;
      const mutation=this.mutation;
      if(mutation&&readonlyTables.has(table))throw denied();
      let rows:Row[]=[];
      if(!mutation){
        rows=await selectRows(this.ctx,table,this.filters,this.orders,this.cap);
      }else if(mutation.kind==='insert'){
        if(mutation.rows.length===0)return {data:selection?[]:null,error:null};
        if(mutation.rows.length>500)throw invalid('Too many rows');
        const protectedKey=scopeKey(table);
        const parent=parents[table];
        const ids:string[]=[];
        // Preflight every row for precise authorization errors; retain the
        // SQL guard in the actual atomic batch in case membership changes.
        for (const value of mutation.rows) {
          const key=value[protectedKey];
          if(typeof key!=='string'||!key)throw invalid();
          const allowed=parent
            ? await this.ctx.db.prepare('SELECT 1 FROM '+q(parent.table)+' AS p WHERE p.id=? AND '+scope(parent.table,'p')).bind(key,user).first()
            : await this.ctx.db.prepare('SELECT 1 FROM workspace_members WHERE workspace_id=? AND user_id=?').bind(key,user).first();
          if(!allowed)throw denied();
        }
        const statements:D1PreparedStatement[]=mutation.rows.map(value=>{
          const data=Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined));
          const id=typeof data.id==='string'?data.id:crypto.randomUUID();data.id=id;ids.push(id);
          const keys=Object.keys(data);
          keys.forEach(k=>checkColumn(table,k));
          if(typeof data[protectedKey]!=='string'||!data[protectedKey])throw invalid();
          const bindings:SqlValue[]=[];
          const placeholders=keys.map(key=>{
            const v=encode(key,data[key]);
            if(key!==protectedKey){bindings.push(v);return '?';}
            // An unauthorized insertion violates a required foreign key/NOT NULL,
            // reverting the entire D1 batch instead of committing a valid subset.
            const expr=parent
              ? 'EXISTS (SELECT 1 FROM '+q(parent.table)+' p WHERE p.id = ? AND '+scope(parent.table,'p')+')'
              : 'EXISTS (SELECT 1 FROM workspace_members wm WHERE wm.workspace_id = ? AND wm.user_id = ?)';
            bindings.push(v,user,v);
            return 'CASE WHEN '+expr+' THEN ? ELSE NULL END';
          });
          return this.ctx.db.prepare('INSERT INTO '+q(table)+' ('+keys.map(q).join(',')+') VALUES ('+placeholders.join(',')+')').bind(...bindings);
        });
        await this.ctx.db.batch(statements);
        if(selection){
          const inserted=await selectRows(this.ctx,table,[{column:'id',op:'in',value:ids}]);
          const map=new Map(inserted.map(row=>[row.id,row]));
          rows=ids.flatMap(id=>map.has(id)?[map.get(id)!]:[]);
        }
      }else{
        if(!this.filters.length)throw invalid('A mutation requires a filter');
        const scoped=where(table,user,this.filters);
        if(mutation.kind==='delete'){
          rows=(await this.ctx.db.prepare('DELETE FROM '+q(table)+' AS t WHERE '+scoped.sql+' RETURNING *').bind(...scoped.bindings).all<Row>()).results;
        }else{
          const keys=Object.keys(mutation.values).filter(k=>mutation.values[k]!==undefined);
          if(keys.includes('id')||keys.includes(scopeKey(table)))throw invalid();
          keys.forEach(k=>checkColumn(table,k));
          if(!keys.length) rows=await selectRows(this.ctx,table,this.filters);
          else {
            const changed=(await this.ctx.db.prepare('UPDATE '+q(table)+' AS t SET '+keys.map(k=>q(k)+' = ?').join(',')+' WHERE '+scoped.sql+' RETURNING id').bind(...keys.map(k=>encode(k,mutation.values[k])),...scoped.bindings).all<{id:string}>()).results;
            // AFTER triggers can update totals. Read final, still scoped data.
            if(selection&&changed.length)rows=await selectRows(this.ctx,table,[{column:'id',op:'in',value:changed.map(row=>row.id)}]);
          }
        }
      }
      if(mutation&&!selection)return {data:null,error:null};
      const shaped=await projectRows(this.ctx,rows,selection??{all:true,columns:[],children:[]});
      if(this.cardinality==='many')return {data:shaped,error:null};
      if(shaped.length===1)return {data:shaped[0],error:null};
      if(this.cardinality==='maybe'&&!shaped.length)return {data:null,error:null};
      throw missing();
    }catch(error){return {data:null,error:sanitize(error)};}
  }
  then<TResult1=AdapterResult,TResult2=never>(onfulfilled?:((value:AdapterResult)=>TResult1|PromiseLike<TResult1>)|null,onrejected?:((reason:unknown)=>TResult2|PromiseLike<TResult2>)|null):PromiseLike<TResult1|TResult2>{
    return this.execute().then(onfulfilled,onrejected);
  }
}

export interface TrustedDataClient {
  from(table:string):QueryBuilder;
  rpc(name:string,args?:Record<string,unknown>):Promise<AdapterResult>;
}
export function createRepository(ctx:RpcContext,handlers:RpcHandlers):TrustedDataClient{
  return {
    from:table=>new QueryBuilder(ctx,checkTable(table)),
    async rpc(name,args={}){
      try{
        if(!Object.hasOwn(handlers,name))throw invalid();
        return {data:await handlers[name]!(ctx,args),error:null};
      }catch(error){return {data:null,error:sanitize(error)};}
    }
  };
}
