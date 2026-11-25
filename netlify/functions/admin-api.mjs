import { database, readJson, reply, safeText, supabaseUrl } from './_shared.mjs';

const resources = {
  announcements: { fields: ['title', 'body', 'published_on', 'published'] },
  achievements: { fields: ['title', 'description', 'achieved_on'] },
  projects: { fields: ['title', 'description', 'members', 'project_url', 'completed_on'] },
  members: { fields: ['full_name', 'role', 'bio', 'joined_year'] },
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function authorize(event) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || '';
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = supabaseUrl();
  const anon = process.env.SUPABASE_ANON_KEY || process.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !anon) return false;
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
  if (!response.ok) return false;
  const user = await response.json();
  return user?.app_metadata?.role === 'admin';
}

async function authorizationResponse(event) {
  try {
    return await authorize(event) ? null : reply(401, { message: 'Administrator sign-in is required.' });
  } catch (error) {
    console.error('Admin authorization service failed:', error.message);
    return reply(503, { message: 'Administrator service is temporarily unavailable. Check the Supabase server configuration.' });
  }
}

function filterFields(resource, input) {
  const data = {};
  for (const key of resources[resource].fields) if (Object.hasOwn(input, key)) data[key] = input[key];
  if (Object.keys(data).length !== Object.keys(input).length) throw new Error('Unexpected field in request.');
  return data;
}

function validate(resource, data) {
  const required = resource === 'members' ? ['full_name', 'role'] : ['title', resource === 'announcements' ? 'body' : 'description'];
  for (const key of required) if (!safeText(data[key], key === 'body' || key === 'description' ? 5000 : 160)) throw new Error('Complete the required fields.');
  if (data.project_url && (!/^https:\/\//i.test(data.project_url) || data.project_url.length > 500)) throw new Error('Project links must use HTTPS.');
  if (data.published !== undefined && typeof data.published !== 'boolean') throw new Error('Invalid publish setting.');
}

export const handler = async event => {
  const params = new URLSearchParams(event.rawQuery || '');
  const resource = params.get('resource') || '';
  const id = params.get('id') || '';

  if (event.httpMethod === 'GET' && resources[resource] && params.get('all') !== 'true') {
    try {
      const published = resource === 'announcements' ? '&published=eq.true' : '';
      const rows = await database(`${resource}?select=*&order=created_at.desc${published}`);
      return reply(200, rows);
    } catch (error) {
      console.error('Public content request failed:', error.message);
      return reply(503, { message: 'Content is temporarily unavailable.' });
    }
  }

  if (event.httpMethod !== 'GET') {
    const authResponse = await authorizationResponse(event);
    if (authResponse) return authResponse;
  }

  try {
    if (event.httpMethod === 'GET' && resources[resource] && params.get('all') === 'true') {
      const authResponse = await authorizationResponse(event);
      if (authResponse) return authResponse;
      return reply(200, await database(`${resource}?select=*&order=created_at.desc`));
    }
    if (event.httpMethod === 'GET' && resource === 'applications') {
      const authResponse = await authorizationResponse(event);
      if (authResponse) return authResponse;
      return reply(200, await database('applications?select=*&order=created_at.desc'));
    }
    if (event.httpMethod === 'GET' && resources[resource]) {
      return reply(200, await database(`${resource}?select=*&order=created_at.desc`));
    }
    if (event.httpMethod === 'POST' && resources[resource]) {
      const data = filterFields(resource, await readJson(event));
      validate(resource, data);
      const rows = await database(`${resource}?select=*`, { method: 'POST', body: data, prefer: 'return=representation' });
      return reply(201, rows?.[0] || {});
    }
    if (event.httpMethod === 'PATCH' && resource === 'applications' && uuid.test(id)) {
      const input = await readJson(event);
      if (!['new', 'reviewing', 'accepted', 'declined'].includes(input.status)) return reply(400, { message: 'Invalid application status.' });
      const rows = await database(`applications?id=eq.${id}&select=id,status`, { method: 'PATCH', body: { status: input.status }, prefer: 'return=representation' });
      return rows?.length ? reply(200, rows[0]) : reply(404, { message: 'Application not found.' });
    }
    if (event.httpMethod === 'PATCH' && resources[resource] && uuid.test(id)) {
      const data = filterFields(resource, await readJson(event));
      validate(resource, data);
      data.updated_at = new Date().toISOString();
      const rows = await database(`${resource}?id=eq.${id}&select=*`, { method: 'PATCH', body: data, prefer: 'return=representation' });
      return rows?.length ? reply(200, rows[0]) : reply(404, { message: 'Record not found.' });
    }
    if (event.httpMethod === 'DELETE' && resources[resource] && uuid.test(id)) {
      await database(`${resource}?id=eq.${id}`, { method: 'DELETE' });
      return reply(200, { ok: true });
    }
    return reply(400, { message: 'Unsupported dashboard request.' });
  } catch (error) {
    console.error('Admin API request failed:', error.message);
    const serviceFailure = error.message === 'Server configuration is incomplete.' ||
      /^Database request failed \(/u.test(error.message) ||
      (error instanceof TypeError && /fetch failed/u.test(error.message));
    if (serviceFailure) return reply(503, { message: 'Admin database service is temporarily unavailable. Check the Supabase server variables in Netlify.' });
    return reply(400, { message: 'The request could not be completed. Check the entered values.' });
  }
};
