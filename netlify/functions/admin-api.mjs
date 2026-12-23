import { checkAdmin, describeAccount, listAccounts, removeAccount } from '../lib/accounts.mjs';
import { cleanRecord, resources } from '../lib/content.mjs';
import { MAX_IMAGE_REQUEST, removeImage, saveImage, withImageUrl } from '../lib/images.mjs';
import { InvalidRequest, database, publicCache, readJson, reply } from '../lib/shared.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses = ['new', 'reviewing', 'accepted', 'declined'];
// Descriptions may use 5,000 characters of up to 4 bytes each.
const MAX_RECORD_REQUEST = 40000;

async function listContent(resource, publishedOnly) {
  const { publishable, images, compare } = resources[resource];
  const rows = await database(`${resource}?select=*&order=created_at.desc${publishable && publishedOnly ? '&published=eq.true' : ''}`);
  const sorted = rows.sort(compare);
  return images ? sorted.map(withImageUrl) : sorted;
}

async function denyUnlessAdmin(event) {
  try {
    const { status, user } = await checkAdmin(event);
    if (status === 'ok') return { user };
    if (status === 'two-factor') return { denied: reply(403, { code: 'two_factor_required', message: 'Enter your two-factor code.' }) };
    return { denied: reply(401, { message: 'Unauthorized.' }) };
  } catch (error) {
    console.error('Admin authorization service failed:', error.message);
    return { denied: reply(503, { message: 'Administrator service is temporarily unavailable.' }) };
  }
}

async function handleContent(event, resource, id) {
  const { images } = resources[resource];
  const present = images ? withImageUrl : row => row;
  if (event.httpMethod === 'GET') return reply(200, await listContent(resource, false));
  if (event.httpMethod === 'POST') {
    const data = cleanRecord(resource, await readJson(event, MAX_RECORD_REQUEST));
    const rows = await database(`${resource}?select=*`, { method: 'POST', body: data, prefer: 'return=representation' });
    return reply(201, present(rows[0]));
  }
  if (!uuid.test(id)) return null;
  if (event.httpMethod === 'PATCH') {
    const data = cleanRecord(resource, await readJson(event, MAX_RECORD_REQUEST));
    const previous = images ? (await database(`${resource}?id=eq.${id}&select=image_path`))[0] : null;
    data.updated_at = new Date().toISOString();
    const rows = await database(`${resource}?id=eq.${id}&select=*`, { method: 'PATCH', body: data, prefer: 'return=representation' });
    if (!rows?.length) return reply(404, { message: 'Record not found.' });
    if (previous?.image_path && previous.image_path !== data.image_path) await removeImage(previous.image_path);
    return reply(200, present(rows[0]));
  }
  if (event.httpMethod === 'DELETE') {
    const rows = await database(`${resource}?id=eq.${id}&select=*`, { method: 'DELETE', prefer: 'return=representation' });
    if (images) await removeImage(rows?.[0]?.image_path);
    return reply(200, { ok: true });
  }
  return null;
}

async function handleApplications(event, id) {
  if (event.httpMethod === 'GET') return reply(200, await database('applications?select=*&order=created_at.desc'));
  if (event.httpMethod !== 'PATCH' || !uuid.test(id)) return null;
  const input = await readJson(event);
  if (!statuses.includes(input?.status)) throw new InvalidRequest('Invalid application status.');
  const rows = await database(`applications?id=eq.${id}&select=id,status`, { method: 'PATCH', body: { status: input.status }, prefer: 'return=representation' });
  return rows?.length ? reply(200, rows[0]) : reply(404, { message: 'Application not found.' });
}

async function handleAccounts(event, id, page) {
  if (event.httpMethod === 'GET') return reply(200, await listAccounts(/^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1));
  if (event.httpMethod !== 'DELETE' || !uuid.test(id)) return null;
  return await removeAccount(id) ? reply(200, { ok: true }) : reply(404, { message: 'Account not found.' });
}

export const handler = async event => {
  const params = new URLSearchParams(event.rawQuery || '');
  const resource = params.get('resource') || '';
  const id = params.get('id') || '';
  const isContent = Object.hasOwn(resources, resource);

  if (event.httpMethod === 'GET' && isContent && params.get('all') !== 'true') {
    try {
      return reply(200, await listContent(resource, true), publicCache);
    } catch (error) {
      console.error('Public content request failed:', error.message);
      return reply(503, { message: 'Content is temporarily unavailable.' });
    }
  }

  // Everything below is private.
  const { user, denied } = await denyUnlessAdmin(event);
  if (denied) return denied;

  try {
    let response = null;
    if (isContent) response = await handleContent(event, resource, id);
    else if (resource === 'applications') response = await handleApplications(event, id);
    else if (resource === 'accounts') response = await handleAccounts(event, id, params.get('page') || '');
    else if (resource === 'session' && event.httpMethod === 'GET') response = reply(200, describeAccount(user));
    else if (resource === 'images' && event.httpMethod === 'POST') response = reply(201, { image_path: await saveImage(await readJson(event, MAX_IMAGE_REQUEST)) });
    return response || reply(400, { message: 'Unsupported dashboard request.' });
  } catch (error) {
    if (error instanceof InvalidRequest) return reply(400, { message: error.message });
    console.error('Admin API request failed:', error.message);
    return reply(503, { message: 'The service is temporarily unavailable. Please try again later.' });
  }
};
