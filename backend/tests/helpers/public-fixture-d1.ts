import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { D1Database,D1PreparedStatement,D1Result,SqlValue } from '../../src/db/d1.ts';

export function createPublicFixture(sql: string): D1Database & { close():void } {
  const engine=new DatabaseSync(':memory:');
  engine.exec(sql);
  class Statement implements D1PreparedStatement {
    constructor(readonly query: string, readonly args: SqlValue[]=[]) {}
    bind(...args:SqlValue[]) {return new Statement(this.query,args);}
    values(): SQLInputValue[] {return this.args.map(v=>v instanceof ArrayBuffer ? new Uint8Array(v) : v);}
    async first<T=Record<string,unknown>>(column?:string):Promise<T|null> {
      const row=engine.prepare(this.query).get(...this.values());
      return (column ? row?.[column] : row) as T|null ?? null;
    }
    async all<T=Record<string,unknown>>():Promise<D1Result<T>> {
      return {success:true,results:engine.prepare(this.query).all(...this.values()) as T[]};
    }
    async run<T=Record<string,unknown>>():Promise<D1Result<T>> {
      const result=engine.prepare(this.query).run(...this.values());
      return {success:true,results:[],meta:{changes:Number(result.changes)}};
    }
    execute<T>():D1Result<T> {
      const statement=engine.prepare(this.query);
      if (statement.columns().length) return {success:true,results:statement.all(...this.values()) as T[]};
      const result=statement.run(...this.values());
      return {success:true,results:[],meta:{changes:Number(result.changes)}};
    }
  }
  return {
    prepare(sql) {return new Statement(sql);},
    async batch<T=Record<string,unknown>>(statements:D1PreparedStatement[]):Promise<D1Result<T>[]> {
      engine.exec('BEGIN');
      try {
        const results=statements.map(statement=>(statement as Statement).execute<T>());
        engine.exec('COMMIT');
        return results;
      } catch (error) {engine.exec('ROLLBACK');throw error;}
    },
    close(){engine.close();}
  };
}
