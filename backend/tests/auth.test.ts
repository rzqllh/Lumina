import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestD1 } from './helpers/sqlite-d1.ts';
import { handleRequest, type Env } from '../src/index.ts';
import { createSession } from '../src/auth/session.ts';
import { base64Url, sha256 } from '../src/auth/crypto.ts';
import { verifyGoogleIdToken } from '../src/auth/google-oidc.ts';
import { domainOperationNames } from '../../src/lib/domain-operation-names.ts';
import { isOperationName, isPublicOperation } from '../src/domain/operation-registry.ts';

const origin = 'https://lumina.example';
const envFor = (db: Env['DB']): Env => ({ DB: db, APP_ORIGIN: origin, GOOGLE_CLIENT_ID: 'fixture-client', GOOGLE_CLIENT_SECRET: 'fixture-secret', DEV_ADMIN_EMAIL:'fixture@example.invalid' });
const get = (path: string, cookie?: string) => new Request(origin + path, { headers: cookie ? { cookie } : {} });
const post = (path: string, data: unknown, cookie?: string, requestOrigin = origin) => new Request(origin + path, {
  method: 'POST', headers: { origin: requestOrigin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(data),
});
type FixtureD1 = ReturnType<typeof createTestD1>;
async function seedUser(db: FixtureD1, name = 'Fixture', admitted = true, email?: string) {
  const id = crypto.randomUUID();
  const address = email ?? id+'@example.invalid';
  await db.prepare('INSERT INTO users(id,google_sub,email,name) VALUES(?,?,?,?)').bind(id, id, address, name).run();
  if (admitted) await db.prepare('INSERT INTO auth_admissions(email,granted_at) VALUES(?,?)').bind(address,new Date().toISOString()).run();
  return id;
}
async function userCookie(db: FixtureD1, id: string) {
  return '__Host-lumina_session=' + await createSession(get('/'), db, id);
}

test('dispatch exposes exactly 105 named operations, with only three public token contracts', () => {
  assert.equal(domainOperationNames.length, 105);
  assert.equal(new Set(domainOperationNames).size, 105);
  assert.ok(domainOperationNames.every(isOperationName));
  assert.deepEqual(domainOperationNames.filter(isPublicOperation).sort(), ['getPublicBriefIntakeRpc','getPublicProjectStatusRpc','submitPublicBriefRpc']);
  assert.equal(isOperationName('constructor'), false);
  assert.equal(isOperationName('from'), false);
});

test('public share and brief documents are non-indexable and suppress referrers', async () => {
  const db=createTestD1();
  try {
    const env={...envFor(db),ASSETS:{fetch:async()=>new Response('<html>',{headers:{'content-type':'text/html'}})}};
    for(const path of ['/share/fixture-token','/brief/fixture-token']){
      const page=await handleRequest(get(path),env);
      assert.equal(page.headers.get('x-robots-tag'),'noindex, nofollow');
      assert.equal(page.headers.get('referrer-policy'),'no-referrer');
    }
  }finally{db.close();}
});

test('health reports ready only with the migrated schema', async () => {
  const empty = createTestD1('');
  const migrated = createTestD1();
  try {
    assert.equal((await handleRequest(get('/api/health'), envFor(empty))).status, 503);
    const ready = await handleRequest(get('/api/health'), envFor(migrated));
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { data: { status: 'ok' } });
  } finally { empty.close(); migrated.close(); }
});

test('unapproved and revoked accounts cannot use a stored private session', async () => {
  const db = createTestD1();
  try {
    const id = await seedUser(db, 'Unapproved', false);
    const cookie = await userCookie(db, id);
    const env = { ...envFor(db), DEV_ADMIN_EMAIL: 'developer@example.invalid' };
    const profile = await handleRequest(get('/api/auth/session', cookie), env);
    assert.deepEqual(await profile.json(), { data: null });
    assert.equal((await handleRequest(post('/api/auth/workspace', {}, cookie), env)).status, 401);
  } finally { db.close(); }
});

test('Worker auth/session/tenant/CSRF boundaries with disposable D1', async () => {
  const db = createTestD1();
  try {
    const env = envFor(db);
    const anon = await handleRequest(get('/api/auth/session'), env);
    assert.equal(anon.status, 200);
    assert.deepEqual(await anon.json(), { data: null });
    assert.equal((await handleRequest(post('/api/domain/fetchClients', { args:['anything'] }), env)).status, 401);
    assert.equal((await handleRequest(post('/api/domain/from', { args:['users'] }), env)).status, 404);
    assert.equal((await handleRequest(post('/api/domain/fetchClients', { args:['anything'] }, undefined, 'https://evil.invalid'), env)).status, 403);
    const userA = await seedUser(db,'Fixture A'), userB = await seedUser(db,'Fixture B');
    const cookieA = await userCookie(db,userA), cookieB = await userCookie(db,userB);
    const sessions = await Promise.all([handleRequest(get('/api/auth/session',cookieA),env),handleRequest(get('/api/auth/session',cookieB),env)]);
    const profileA = await sessions[0].json() as {data:{user:{id:string};expiresAt:string}};
    assert.equal(profileA.data.user.id,userA);
    assert.ok(!JSON.stringify(profileA).includes(cookieA.split('=')[1]));
    const bootA = await Promise.all([handleRequest(post('/api/auth/workspace',{},cookieA),env),handleRequest(post('/api/auth/workspace',{},cookieA),env)]);
    assert.ok(bootA.every(r=>r.status===200));
    const [rowA,again] = await Promise.all(bootA.map(r=>r.json())) as {data:{id:string;role:string;isNew:boolean}}[];
    assert.equal(rowA.data.id, again.data.id);
    assert.equal(rowA.data.role,'owner');
    assert.equal(Number(rowA.data.isNew)+Number(again.data.isNew),1);
    const rowB = await (await handleRequest(post('/api/auth/workspace',{},cookieB),env)).json() as {data:{id:string}};
    assert.notEqual(rowB.data.id,rowA.data.id);
    const create = await handleRequest(post('/api/domain/createClient',{args:[{workspace_id:rowA.data.id,display_name:'Local fixture'}]},cookieA),env);
    assert.equal(create.status,200);
    const crossWrite = await handleRequest(post('/api/domain/createClient',{args:[{workspace_id:rowB.data.id,display_name:'Forbidden'}]},cookieA),env);
    assert.equal(crossWrite.status,403);
    const invalid= await handleRequest(post('/api/domain/createClient',{args:[{workspace_id:rowA.data.id,display_name:''}]},cookieA),env);
    assert.equal(invalid.status,400);
    assert.equal((await handleRequest(post('/api/auth/logout',{},cookieA,'https://evil.invalid'),env)).status,403);
    const logout=await handleRequest(post('/api/auth/logout',{},cookieA),env);
    assert.equal(logout.status,200);
    assert.match(logout.headers.get('set-cookie')??'', /Max-Age=0; Secure; HttpOnly; SameSite=Lax/);
    assert.deepEqual(await (await handleRequest(get('/api/auth/session',cookieA),env)).json(),{data:null});
    assert.equal((await handleRequest(get('/api/auth/session'),{DB:db})).status,503);
  } finally { db.close(); }
});

test('developer manages only admissions; revoke prevents stale private sessions and preserves isolated workspaces', async () => {
  const db=createTestD1();
  try {
    const env=envFor(db), developer=await seedUser(db,'Developer',false,'fixture@example.invalid');
    const user=await seedUser(db,'Internal fixture',false,'staff@example.invalid');
    const adminCookie=await userCookie(db,developer), deniedCookie=await userCookie(db,user);
    const adminProfile=await (await handleRequest(get('/api/auth/session',adminCookie),env)).json() as {data:{isDevAdmin:boolean}};
    assert.equal(adminProfile.data.isDevAdmin,true);
    assert.equal((await handleRequest(get('/api/admin/admissions'),env)).status,401);
    assert.equal((await handleRequest(get('/api/admin/admissions',deniedCookie),env)).status,401);
    assert.equal((await handleRequest(post('/api/admin/admissions',{action:'grant',email:'staff@example.invalid'},adminCookie,'https://foreign.example.invalid'),env)).status,403);
    assert.equal((await handleRequest(post('/api/admin/admissions',{action:'revoke',email:'fixture@example.invalid'},adminCookie),env)).status,400);
    const grant=await handleRequest(post('/api/admin/admissions',{action:'grant',email:' Staff@Example.Invalid '},adminCookie),env);
    assert.equal(grant.status,200);
    const result=await grant.json() as {data:Array<Record<string,unknown>>};
    assert.equal(result.data[0].email,'staff@example.invalid');
    assert.deepEqual(Object.keys(result.data[0]).sort(),['email','granted_at','revoked_at']);
    const cookie=await userCookie(db,user);
    assert.equal((await handleRequest(get('/api/admin/admissions',cookie),env)).status,403);
    assert.equal((await handleRequest(post('/api/admin/admissions',{action:'grant',email:'other@example.invalid'},cookie),env)).status,403);
    const adminWs=await (await handleRequest(post('/api/auth/workspace',{},adminCookie),env)).json() as {data:{id:string}};
    const userWs=await (await handleRequest(post('/api/auth/workspace',{},cookie),env)).json() as {data:{id:string}};
    assert.notEqual(adminWs.data.id,userWs.data.id);
    assert.equal((await handleRequest(post('/api/domain/createClient',{args:[{workspace_id:userWs.data.id,display_name:'Internal only'}]},cookie),env)).status,200);
    const read=await handleRequest(post('/api/domain/fetchClients',{args:[userWs.data.id]},adminCookie),env);
    assert.equal((await read.text()).includes('Internal only'),false);
    assert.equal((await handleRequest(post('/api/domain/createClient',{args:[{workspace_id:userWs.data.id,display_name:'Forbidden'}]},adminCookie),env)).status,403);
    const revoke=await handleRequest(post('/api/admin/admissions',{action:'revoke',email:'staff@example.invalid'},adminCookie),env);
    assert.equal(revoke.status,200);
    assert.deepEqual(await (await handleRequest(get('/api/auth/session',cookie),env)).json(),{data:null});
    assert.equal((await handleRequest(post('/api/auth/workspace',{},cookie),env)).status,401);
    assert.ok(await db.prepare('SELECT 1 FROM workspaces WHERE id=?').bind(userWs.data.id).first());
    assert.equal((await handleRequest(post('/api/admin/admissions',{action:'grant',email:'staff@example.invalid'},adminCookie),env)).status,200);
    assert.deepEqual(await (await handleRequest(get('/api/auth/session',cookie),env)).json(),{data:null});
    const newCookie=await userCookie(db,user);
    const recovered=await (await handleRequest(post('/api/auth/workspace',{},newCookie),env)).json() as {data:{id:string}};
    assert.equal(recovered.data.id,userWs.data.id);
  } finally {db.close();}
});

async function oidcFixture() {
  const pair = await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk',pair.publicKey), kid:'fixture-key', alg:'RS256', use:'sig' };
  const encode = (value: unknown) => base64Url(new TextEncoder().encode(JSON.stringify(value)));
  const token = async (nonce:string, overrides: Record<string,unknown> = {}) => {
    const now = Math.floor(Date.now()/1000);
    const head = encode({alg:'RS256',kid:jwk.kid});
    const payload = encode({iss:'https://accounts.google.com',sub:'google-fixture-user',aud:'fixture-client',exp:now+300,iat:now,nonce,email:'fixture@example.invalid',email_verified:true,name:'Fixture Person',...overrides});
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(head+'.'+payload));
    return head+'.'+payload+'.'+base64Url(new Uint8Array(signature));
  };
  return {jwk,token};
}

test('real OIDC state/PKCE signature/nonce/session issuance flow with signed fixture token; replay rejected', async () => {
  const db=createTestD1(); const original=globalThis.fetch;
  try {
    const env=envFor(db);
    const start=await handleRequest(get('/api/auth/google/start?returnTo=%2Fprojects'),env);
    assert.equal(start.status,302);
    const oauth=new URL(start.headers.get('location')!);
    assert.equal(oauth.origin,'https://accounts.google.com');
    assert.equal(oauth.searchParams.get('scope'),'openid email profile');
    assert.equal(oauth.searchParams.get('code_challenge_method'),'S256');
    const state=oauth.searchParams.get('state')!;
    const nonce=oauth.searchParams.get('nonce')!;
    assert.equal(state.length,43);
    const stateCookie=start.headers.get('set-cookie')!;
    assert.match(stateCookie,/Secure; HttpOnly; SameSite=Lax/);
    const cookie=stateCookie.split(';')[0];
    const invalid=await handleRequest(get('/api/auth/google/callback?state='+state+'&code=wrong'),env);
    assert.equal(invalid.headers.get('location'),'/login?error=auth_failed');
    const fixture=await oidcFixture();
    let exchanges=0;
    globalThis.fetch=async (input,init)=>{
      const url=String(input);
      if(url==='https://oauth2.googleapis.com/token'){
        exchanges++;
        const body=new URLSearchParams(String(init?.body));
        assert.equal(body.get('client_id'),'fixture-client');
        assert.equal(body.get('code'),'fixture-code');
        assert.equal(body.get('redirect_uri'),origin+'/api/auth/google/callback');
        assert.equal(base64Url(await sha256(body.get('code_verifier')!)),oauth.searchParams.get('code_challenge'));
        return Response.json({id_token:await fixture.token(nonce)});
      }
      if(url==='https://www.googleapis.com/oauth2/v3/certs')return Response.json({keys:[fixture.jwk]});
      throw new Error('Unexpected network access in fixture');
    };
    const callback=await handleRequest(get('/api/auth/google/callback?state='+state+'&code=fixture-code',cookie),env);
    assert.equal(callback.status,302);
    assert.equal(callback.headers.get('location'),'/auth/callback?returnTo=%2Fprojects');
    const cookies=callback.headers.getSetCookie();
    const sessionCookie=cookies.find(value=>value.startsWith('__Host-lumina_session='))!;
    assert.match(sessionCookie,/Secure; HttpOnly; SameSite=Lax/);
    const profile=await handleRequest(get('/api/auth/session',sessionCookie.split(';')[0]),env);
    const data=await profile.json() as {data:{user:{email:string;id:string};expiresAt:string}};
    assert.equal(data.data.user.email,'fixture@example.invalid');
    assert.ok(data.data.user.id);
    const replay=await handleRequest(get('/api/auth/google/callback?state='+state+'&code=fixture-code',cookie),env);
    assert.equal(replay.headers.get('location'),'/login?error=auth_failed');
    assert.equal(exchanges,1);
  } finally { globalThis.fetch=original; db.close(); }
});

test('verified but unapproved Google identity creates no user, session or workspace', async () => {
  const db=createTestD1(), env=envFor(db), fixture=await oidcFixture(), original=globalThis.fetch;
  try {
    const start=await handleRequest(get('/api/auth/google/start'),env);
    const oauth=new URL(start.headers.get('location')!);
    const state=oauth.searchParams.get('state')!,nonce=oauth.searchParams.get('nonce')!;
    const cookie=start.headers.get('set-cookie')!.split(';')[0];
    globalThis.fetch=async input=>{
      if(String(input)==='https://oauth2.googleapis.com/token') return Response.json({id_token:await fixture.token(nonce,{email:'unapproved@example.invalid',sub:'unapproved-sub'})});
      if(String(input)==='https://www.googleapis.com/oauth2/v3/certs') return Response.json({keys:[fixture.jwk]});
      throw Error('Unexpected fixture request');
    };
    const callback=await handleRequest(get('/api/auth/google/callback?state='+state+'&code=fixture-code',cookie),env);
    assert.equal(callback.headers.get('location'),'/login?error=auth_failed');
    assert.equal(callback.headers.getSetCookie().some(value=>value.startsWith('__Host-lumina_session=')),false);
    for (const table of ['users','auth_sessions','workspaces']) assert.equal((await db.prepare('SELECT count(*) AS count FROM '+table).first<{count:number}>())?.count,0);
  } finally {globalThis.fetch=original;db.close();}
});

test('approved Google identity remains stable and an email cannot adopt a different subject', async () => {
  const db=createTestD1(), env=envFor(db), fixture=await oidcFixture(), original=globalThis.fetch;
  try {
    await db.prepare('INSERT INTO auth_admissions(email,granted_at) VALUES(?,?)').bind('staff@example.invalid',new Date().toISOString()).run();
    async function login(subject:string) {
      const start=await handleRequest(get('/api/auth/google/start'),env);
      const oauth=new URL(start.headers.get('location')!), state=oauth.searchParams.get('state')!, nonce=oauth.searchParams.get('nonce')!;
      const cookie=start.headers.get('set-cookie')!.split(';')[0];
      globalThis.fetch=async input=>{
        if(String(input)==='https://oauth2.googleapis.com/token')return Response.json({id_token:await fixture.token(nonce,{email:'staff@example.invalid',sub:subject})});
        if(String(input)==='https://www.googleapis.com/oauth2/v3/certs')return Response.json({keys:[fixture.jwk]});
        throw Error('Unexpected fixture request');
      };
      return handleRequest(get('/api/auth/google/callback?state='+state+'&code=fixture-code',cookie),env);
    }
    const first=await login('stable-subject');
    const cookie1=first.headers.getSetCookie().find(v=>v.startsWith('__Host-lumina_session='))!.split(';')[0];
    const profile1=await (await handleRequest(get('/api/auth/session',cookie1),env)).json() as {data:{user:{id:string};isDevAdmin:boolean}};
    assert.equal(profile1.data.isDevAdmin,false);
    const ws1=await (await handleRequest(post('/api/auth/workspace',{},cookie1),env)).json() as {data:{id:string}};
    const again=await login('stable-subject');
    const cookie2=again.headers.getSetCookie().find(v=>v.startsWith('__Host-lumina_session='))!.split(';')[0];
    const profile2=await (await handleRequest(get('/api/auth/session',cookie2),env)).json() as {data:{user:{id:string}}};
    const ws2=await (await handleRequest(post('/api/auth/workspace',{},cookie2),env)).json() as {data:{id:string}};
    assert.equal(profile1.data.user.id,profile2.data.user.id);assert.equal(ws1.data.id,ws2.data.id);
    const different=await login('different-subject');
    assert.equal(different.headers.get('location'),'/login?error=auth_failed');
    assert.equal((await db.prepare('SELECT count(*) AS count FROM users').first<{count:number}>())?.count,1);
    assert.equal((await db.prepare('SELECT count(*) AS count FROM workspaces').first<{count:number}>())?.count,1);
  }finally{globalThis.fetch=original;db.close();}
});

test('OIDC verifier rejects wrong audience, nonce, expiry, unverified email and tampered signatures', async () => {
  const fixture=await oidcFixture();
  const fetchKeys = async () => Response.json({keys:[fixture.jwk]});
  for (const overrides of [{aud:'other'}, {nonce:'wrong'}, {exp:Math.floor(Date.now()/1000)-1}, {email_verified:false}]) {
    await assert.rejects(verifyGoogleIdToken(await fixture.token('expected',overrides),'fixture-client','expected',fetchKeys));
  }
  const signed=await fixture.token('expected');
  const parts=signed.split('.'); parts[2]= (parts[2][0]==='A'?'B':'A')+parts[2].slice(1);
  await assert.rejects(verifyGoogleIdToken(parts.join('.'),'fixture-client','expected',fetchKeys));
});
