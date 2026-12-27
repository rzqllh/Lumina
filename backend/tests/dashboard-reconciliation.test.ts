import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRepository } from '../src/db/repository';
import { createDashboardApi } from '../src/domain/adapters/dashboard-api';
import { createTestD1 } from './helpers/sqlite-d1';

test('fresh D1 dashboard uses explicit device date and exclusive 14-day horizon', async () => {
  const db = createTestD1();
  const user = crypto.randomUUID(), ws = crypto.randomUUID();
  try {
    await db.batch([
      db.prepare('INSERT INTO users(id,google_sub,email) VALUES(?,?,?)').bind(user,user,'fixture@example.invalid'),
      db.prepare('INSERT INTO workspaces(id,name) VALUES(?,?)').bind(ws,'Fixture workspace'),
      db.prepare('INSERT INTO workspace_members(workspace_id,user_id,role) VALUES(?,?,?)').bind(ws,user,'owner'),
    ]);
    const repo = createRepository({ db, userId:user }, {});
    const client = (await repo.from('clients').insert({workspace_id:ws,display_name:'Fixture'}).select().single()).data;
    const project = (await repo.from('projects').insert({workspace_id:ws,client_id:client.id,title:'Fixture'}).select().single()).data;
    const rows = [
      ['2026-12-26','Yesterday'],
      ['2026-12-27','Today'],
      ['2027-01-09','Day thirteen'],
      ['2027-01-10','Day fourteen'],
    ].map(([date,title]) => ({workspace_id:ws,project_id:project.id,date,title}));
    const inserted = await repo.from('sessions').insert(rows);
    assert.equal(inserted.error,null);
    const api=createDashboardApi(repo);
    const summary=await api.fetchWorkspaceDashboardData(ws,'2026-12-27');
    assert.deepEqual(summary.upcomingSessions.map(s=>s.title),['Today','Day thirteen']);
    assert.deepEqual(summary.todayItems.map(s=>s.title),['Today']);
    await assert.rejects(api.fetchWorkspaceDashboardData(ws, '2026-02-30'));
    const events=await api.fetchWorkspaceCalendarEvents(ws);
    assert.equal(events.length,4);
  } finally { db.close(); }
});
