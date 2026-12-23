import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { PUBLIC, SECRET, URL_BASE, createFakeSupabase } from '../test-support/fake-supabase.mjs';
import { handler } from '../netlify/functions/admin-api.mjs';

Object.assign(process.env, { SUPABASE_URL: URL_BASE, SUPABASE_ANON_KEY: PUBLIC, SUPABASE_SECRET_KEY: SECRET });
console.error = () => {};
let supabase, admin;
beforeEach(() => {
  supabase = createFakeSupabase();
  globalThis.fetch = supabase.fetch;
  admin = supabase.addUser('admin@example.com', { admin: true });
});

async function call(httpMethod, query, { token, body } = {}) {
  const result = await handler({ httpMethod, rawQuery: query, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body && JSON.stringify(body) });
  return { status: result.statusCode, body: JSON.parse(result.body) };
}
const asAdmin = (method, query, body) => call(method, query, { token: supabase.token(admin), body });
const id = '11111111-1111-4111-8111-111111111111';
const privateRequests = [['GET', 'resource=applications'], ['GET', 'resource=accounts'], ['GET', 'resource=session'], ['GET', 'resource=events&all=true'], ['POST', 'resource=events'], ['POST', 'resource=images'], ['PATCH', `resource=members&id=${id}`], ['DELETE', `resource=accounts&id=${id}`], ['DELETE', `resource=projects&id=${id}`]];

test('visitors and self-registered accounts are refused everywhere without explaining why', async () => {
  // The fake account claims role=admin in user_metadata, which users can edit themselves.
  const token = supabase.token(supabase.addUser('fake@example.com'));
  for (const [method, query] of privateRequests) for (const credentials of [{}, { token }, { token: 'garbage' }]) {
    assert.deepEqual(await call(method, query, { ...credentials, body: {} }), { status: 401, body: { message: 'Unauthorized.' } }, `${method} ${query}`);
  }
  assert.ok(!supabase.calls.some(entry => entry.includes('/rest/') || entry.includes('/storage/')), 'nothing private was touched');
});

test('an admin with two-factor on needs a two-factor session', async () => {
  admin.factors = [{ id, status: 'verified' }];
  for (const [method, query] of privateRequests) assert.equal((await call(method, query, { token: supabase.token(admin, 'aal1'), body: {} })).body.code, 'two_factor_required');
  assert.equal((await call('GET', 'resource=session', { token: supabase.token(admin, 'aal2') })).status, 200);
});

test('a half-finished two-factor setup does not lock the admin out', async () => {
  admin.factors = [{ id, status: 'unverified' }];
  assert.equal((await asAdmin('GET', 'resource=session')).status, 200);
});

test('accounts are listed in pages with only the needed details, and flag open sign-ups', async () => {
  for (let index = 0; index < 60; index += 1) supabase.addUser(`fake${index}@example.com`);
  const first = (await asAdmin('GET', 'resource=accounts')).body;
  assert.equal(first.accounts.length, 50); assert.equal(first.more, true); assert.equal(first.signups_open, true);
  assert.deepEqual(Object.keys(first.accounts[0]).sort(), ['admin', 'confirmed', 'created_at', 'email', 'id', 'last_sign_in_at', 'two_factor']);
  supabase.disableSignup = true;
  const second = (await asAdmin('GET', 'resource=accounts&page=2')).body;
  assert.equal(second.accounts.length, 11); assert.equal(second.more, false); assert.equal(second.signups_open, false);
});

test('fake accounts can be removed but administrators cannot', async () => {
  const fake = supabase.addUser('fake@example.com');
  assert.equal((await asAdmin('DELETE', `resource=accounts&id=${fake.id}`)).status, 200);
  assert.equal((await asAdmin('DELETE', `resource=accounts&id=${admin.id}`)).status, 400);
  assert.deepEqual(supabase.users.map(user => user.email), ['admin@example.com']);
});

test('only successful public content may be cached', async () => {
  const cache = async (rawQuery, token) => (await handler({ httpMethod: 'GET', rawQuery, headers: token ? { authorization: `Bearer ${token}` } : {} })).headers;
  assert.match((await cache('resource=events'))['netlify-cdn-cache-control'], /s-maxage=30/);
  for (const query of ['resource=events&all=true', 'resource=applications', 'resource=accounts', 'resource=session']) for (const token of [undefined, supabase.token(admin)]) {
    const headers = await cache(query, token);
    assert.equal(headers['cache-control'], 'no-store'); assert.equal(headers['netlify-cdn-cache-control'], undefined);
  }
  supabase.tables.events = undefined;
  assert.equal((await cache('resource=events'))['cache-control'], 'no-store');
});

test('hidden events stay private', async () => {
  const event = { title: 'Draft', description: 'Text', event_date: '2027-01-10', published: false };
  assert.equal((await asAdmin('POST', 'resource=events', event)).status, 201);
  assert.deepEqual((await call('GET', 'resource=events')).body, []);
  assert.equal((await asAdmin('GET', 'resource=events&all=true')).body.length, 1);
});

test('pictures are stored, shown, replaced and cleaned up', async () => {
  const data = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]).toString('base64');
  const upload = async () => (await asAdmin('POST', 'resource=images', { data })).body.image_path;
  const record = { full_name: 'A', role: 'President', image_path: await upload() };
  const saved = (await asAdmin('POST', 'resource=members', record)).body;
  assert.equal(saved.image_url, `${URL_BASE}/storage/v1/object/public/site-images/${record.image_path}`);
  const replacement = await upload();
  await asAdmin('PATCH', `resource=members&id=${saved.id}`, { ...record, image_path: replacement });
  assert.deepEqual([...supabase.files.keys()], [replacement]);
  await asAdmin('DELETE', `resource=members&id=${saved.id}`);
  assert.equal(supabase.files.size, 0);
});

test('only real JPEG data under 2 MB is stored', async () => {
  const jpeg = size => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(size)]).toString('base64');
  for (const data of [undefined, '', 'not base64!', Buffer.from('<svg onload=alert(1)>').toString('base64'), jpeg(2 * 1024 * 1024), jpeg(5 * 1024 * 1024)]) {
    assert.equal((await asAdmin('POST', 'resource=images', { data })).status, 400);
  }
  assert.equal(supabase.files.size, 0);
  assert.equal((await asAdmin('POST', 'resource=images', { data: jpeg(2 * 1024 * 1024 - 3) })).status, 201);
});
