import { randomUUID } from 'node:crypto';

/** A small in-memory stand-in for the Supabase REST, Auth and Storage endpoints this site uses. */
export const URL_BASE = 'https://mock.supabase.co';
export const SECRET = 'sb_secret_test';
export const PUBLIC = 'sb_publishable_test';

export function createFakeSupabase() {
  const state = {
    tables: { applications: [], announcements: [], events: [], achievements: [], projects: [], members: [] },
    files: new Map(), disableSignup: false, users: [], calls: [],
  };
  const json = (body, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });

  state.addUser = (email, { admin = false, password = 'pw', factors = [] } = {}) => {
    const user = { id: randomUUID(), aud: 'authenticated', role: 'authenticated', email, password, email_confirmed_at: '2026-12-01T00:00:00Z', created_at: new Date().toISOString(), last_sign_in_at: null, app_metadata: admin ? { role: 'admin' } : {}, user_metadata: { role: 'admin' }, factors };
    state.users.unshift(user);
    return user;
  };
  state.token = (user, aal = 'aal1') => ['e30', Buffer.from(JSON.stringify({ sub: user.id, aal, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url'), 'c2ln'].join('.');
  const visible = ({ password, ...user }) => user;
  const session = (user, aal) => ({ access_token: state.token(user, aal), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `${user.id}:${aal}`, user: visible(user) });

  state.fetch = async (input, init = {}) => {
    const url = new URL(input);
    const method = init.method || 'GET';
    const headers = Object.fromEntries(Object.entries(init.headers || {}).map(([key, value]) => [key.toLowerCase(), value]));
    const path = url.pathname;
    state.calls.push(`${method} ${path}`);
    if (method === 'OPTIONS') return json({});
    const service = headers.apikey === SECRET;
    const body = () => JSON.parse(init.body.toString());
    const bearer = () => {
      try { const claims = JSON.parse(Buffer.from(headers.authorization.split('.')[1], 'base64url')); return { user: state.users.find(user => user.id === claims.sub), aal: claims.aal }; } catch { return {}; }
    };

    if (path.startsWith('/rest/v1/')) {
      if (!service) return json({ message: 'permission denied' }, 401);
      const name = path.slice(9);
      if (name === 'rpc/consume_application_slot') return json(true);
      const id = url.searchParams.get('id')?.replace('eq.', '');
      const table = state.tables[name];
      const now = new Date().toISOString();
      if (method === 'POST') { const row = { id: randomUUID(), created_at: now, updated_at: now, ...body() }; table.push(row); return json([row], 201); }
      const rows = table.filter(row => (!id || row.id === id) && (url.searchParams.get('published') !== 'eq.true' || row.published));
      if (method === 'PATCH') rows.forEach(row => Object.assign(row, body()));
      if (method === 'DELETE') state.tables[name] = table.filter(row => !rows.includes(row));
      return json(rows);
    }
    if (path.startsWith('/storage/v1/object/')) {
      const name = path.split('/').pop();
      if (path.includes('/public/')) return state.files.has(name) ? new Response(state.files.get(name), { headers: { 'content-type': 'image/jpeg' } }) : json({}, 404);
      if (!service) return json({}, 403);
      if (method === 'POST') state.files.set(name, init.body); else state.files.delete(name);
      return json({});
    }
    if (path === '/auth/v1/settings') return json({ disable_signup: state.disableSignup });
    if (path.startsWith('/auth/v1/admin/users')) {
      if (!service) return json({}, 401);
      const id = path.split('/')[5];
      if (!id) { const page = Number(url.searchParams.get('page')), size = Number(url.searchParams.get('per_page')); return json({ users: state.users.slice((page - 1) * size, page * size).map(visible) }); }
      const user = state.users.find(item => item.id === id);
      if (!user) return json({}, 404);
      if (method === 'DELETE') state.users = state.users.filter(item => item !== user);
      return json(visible(user));
    }
    if (path === '/auth/v1/token') {
      const input = body();
      if (url.searchParams.get('grant_type') === 'refresh_token') { const [id, aal] = input.refresh_token.split(':'); return json(session(state.users.find(user => user.id === id), aal)); }
      const user = state.users.find(item => item.email === input.email && item.password === input.password);
      return user ? json(session(user, 'aal1')) : json({ code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
    }
    const { user, aal } = bearer();
    if (path === '/auth/v1/logout') return json(null, 204);
    if (!user) return json({ msg: 'invalid token' }, 401);
    if (path === '/auth/v1/user') return json(visible(user));
    if (path === '/auth/v1/factors') { const factor = { id: randomUUID(), factor_type: 'totp', status: 'unverified' }; user.factors.push(factor); return json({ id: factor.id, type: 'totp', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M1 1h3v3H1zM5 5h3v3H5z"/></svg>', secret: 'TESTSECRET', uri: 'otpauth://totp/x' } }); }
    const factor = user.factors.find(item => item.id === path.split('/')[4]);
    if (path.endsWith('/challenge')) return json({ id: randomUUID(), type: 'totp', expires_at: 9999999999 });
    if (path.endsWith('/verify')) { if (body().code !== '123456') return json({ code: 'mfa_verification_failed', msg: 'Invalid TOTP code' }, 422); factor.status = 'verified'; return json(session(user, 'aal2')); }
    if (method === 'DELETE' && factor) { if (factor.status === 'verified' && aal !== 'aal2') return json({}, 403); user.factors = user.factors.filter(item => item !== factor); return json({ id: factor.id }); }
    return json({ message: `Unhandled ${method} ${path}` }, 500);
  };
  return state;
}
