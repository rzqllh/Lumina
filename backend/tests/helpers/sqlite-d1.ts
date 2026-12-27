/** Disposable, synchronous SQLite fixture behind the D1-shaped async interface. */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import type { D1Database, D1PreparedStatement, D1Result, SqlValue } from '../../src/db/d1.ts';

type NativeValue = string | number | null | Uint8Array;
function nativeValue(value: SqlValue): NativeValue {
  return value instanceof ArrayBuffer ? new Uint8Array(value) : value;
}
class SQLiteStatement implements D1PreparedStatement {
  constructor(private db:DatabaseSync,private sql:string,private values:SqlValue[]=[]){}
  bind(...values:SqlValue[]):SQLiteStatement{return new SQLiteStatement(this.db,this.sql,values);}
  execute<T=Record<string,unknown>>():D1Result<T>{
    let text=this.sql,values=this.values;
    // SQLite's numbered placeholders are supported by D1; Node's binding API
    // treats them as named parameters so normalize for this test-only adapter.
    if (/\?\d+/.test(text)) {
      const reordered:SqlValue[]=[];
      text=text.replace(/\?(\d+)/g,(_match,n)=>{reordered.push(values[Number(n)-1]!);return '?';});
      values=reordered;
    }
    const stmt=this.db.prepare(text);
    const positional=values.map(nativeValue);
    if(stmt.columns().length){
      const results=stmt.all(...positional) as T[];
      const meta=this.db.prepare('SELECT changes() AS changes').get() as {changes:number};
      return {success:true,results,meta};
    }
    const result=stmt.run(...positional);
    return {success:true,results:[],meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid)}};
  }
  async all<T=Record<string,unknown>>(){return this.execute<T>();}
  async run<T=Record<string,unknown>>(){return this.execute<T>();}
  async first<T=Record<string,unknown>>(column?:string):Promise<T|null>{
    const row=this.execute<Record<string,unknown>>().results[0];
    if(!row)return null;
    return (column?row[column]:row) as T;
  }
}
const migrations = new URL('../../migrations/', import.meta.url);
function fixtureSchema() { return readdirSync(migrations).filter(file => file.endsWith('.sql')).sort().map(file => readFileSync(new URL(file,migrations),'utf8')).join('\n'); }
export function createTestD1(sql=fixtureSchema()):D1Database & {close():void}{
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON;');
  db.exec(sql);
  return {
    prepare:sql=>new SQLiteStatement(db,sql),
    async batch<T=Record<string,unknown>>(statements:D1PreparedStatement[]){
      db.exec('BEGIN IMMEDIATE');
      try {
        const results=statements.map(statement=>(statement as SQLiteStatement).execute<T>());
        db.exec('COMMIT');return results;
      }catch(error){db.exec('ROLLBACK');throw error;}
    },
    close:()=>db.close(),
  };
}
