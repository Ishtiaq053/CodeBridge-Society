import { InvalidRequest, serviceFetch, supabaseUrl } from './shared.mjs';

const PER_PAGE = 50;
const publicKey = () => process.env.SUPABASE_ANON_KEY || process.env.PUBLIC_SUPABASE_ANON_KEY;
const isAdmin = user => user?.app_metadata?.role === 'admin';
const hasTwoFactor = user => (user?.factors || []).some(factor => factor.status === 'verified');

/** Only call this for a token Supabase has already verified. */
function assuranceLevel(token) {
  try { return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).aal; } catch { return undefined; }
}

/** Returns { status: 'denied' | 'two-factor' | 'ok', user }. */
export async function checkAdmin(event) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || '';
  const token = authorization.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!publicKey()) throw new Error('Server configuration is incomplete.');
  if (!token) return { status: 'denied' };
  const response = await fetch(`${supabaseUrl()}/auth/v1/user`, { headers: { apikey: publicKey(), authorization: `Bearer ${token}` } });
  if (response.status >= 500) throw new Error(`Sign-in service failed (${response.status}).`);
  if (!response.ok) return { status: 'denied' };
  const user = await response.json();
  if (!isAdmin(user)) return { status: 'denied' };
  if (hasTwoFactor(user) && assuranceLevel(token) !== 'aal2') return { status: 'two-factor' };
  return { status: 'ok', user };
}

export function describeAccount(user) {
  return {
    id: user.id,
    email: user.email || '',
    created_at: user.created_at,
    last_sign_in_at: user.last_sign_in_at || null,
    confirmed: Boolean(user.email_confirmed_at),
    admin: isAdmin(user),
    two_factor: hasTwoFactor(user),
  };
}

async function signupsOpen() {
  const response = await fetch(`${supabaseUrl()}/auth/v1/settings`, { headers: { apikey: publicKey() } });
  if (!response.ok) throw new Error(`Sign-in settings request failed (${response.status}).`);
  return (await response.json()).disable_signup !== true;
}

export async function listAccounts(page) {
  const [response, open] = await Promise.all([
    serviceFetch(`/auth/v1/admin/users?page=${page}&per_page=${PER_PAGE}`),
    signupsOpen(),
  ]);
  if (!response.ok) throw new Error(`Account list request failed (${response.status}).`);
  const users = (await response.json()).users || [];
  return { accounts: users.map(describeAccount), page, more: users.length === PER_PAGE, signups_open: open };
}

/** Deletes an account that is not an administrator. */
export async function removeAccount(id) {
  const found = await serviceFetch(`/auth/v1/admin/users/${id}`);
  if (found.status === 404) return false;
  if (!found.ok) throw new Error(`Account request failed (${found.status}).`);
  if (isAdmin(await found.json())) throw new InvalidRequest('Administrator accounts can only be removed in Supabase.');
  const removed = await serviceFetch(`/auth/v1/admin/users/${id}`, { method: 'DELETE' });
  if (!removed.ok) throw new Error(`Account removal failed (${removed.status}).`);
  return true;
}
