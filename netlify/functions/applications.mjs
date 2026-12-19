import { createHash } from 'node:crypto';
import { database, env, readJson, reply, safeText, wordCount } from './_shared.mjs';

const interests = new Set(['Computer Science', 'Accounting', 'Economics', 'Business', 'Finance']);

export const handler = async event => {
  if (event.httpMethod !== 'POST') return reply(405, { message: 'Method not allowed.' });
  let application;
  try { application = await readJson(event); }
  catch (error) {
    console.warn('Rejected malformed application request:', error.message);
    return reply(400, { message: 'The application request is invalid.' });
  }

  if (typeof application['bot-field'] === 'string' && application['bot-field'].trim()) {
    return reply(202, { ok: true, name: 'applicant' });
  }

  const fullName = typeof application.fullName === 'string' ? application.fullName.trim() : '';
  const email = typeof application.email === 'string' ? application.email.trim().toLowerCase() : '';
  const classGrade = typeof application.classGrade === 'string' ? application.classGrade.trim() : '';
  const whatsapp = typeof application.whatsapp === 'string' ? application.whatsapp.trim() : '';
  const interest = typeof application.skillRole === 'string' ? application.skillRole : '';
  const suitability = typeof application.suitability === 'string' ? application.suitability.trim() : '';
  const leadership = typeof application.leadership === 'string' ? application.leadership.trim() : '';

  if (!safeText(fullName, 120) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      !safeText(classGrade, 80) || !/^\+?[0-9 ()-]{7,32}$/.test(whatsapp) || !interests.has(interest) ||
      !safeText(suitability, 5000) || !safeText(leadership, 5000) || application.consent !== 'on' || wordCount(suitability) > 300 || wordCount(leadership) > 300) {
    return reply(400, { message: 'Check the required fields and keep each written response within 300 words.' });
  }

  try {
    const { url } = env();
    const suppliedIp = event.headers?.['x-nf-client-connection-ip'] || '';
    if (!suppliedIp) return reply(503, { message: 'The application service is temporarily unavailable. Please try again shortly.' });
    const ipHash = createHash('sha256').update(`${url}:${suppliedIp}`).digest('hex');
    const allowed = await database('rpc/consume_application_slot', { method: 'POST', body: { p_ip_hash: ipHash } });
    if (allowed !== true) return reply(429, { message: 'Too many applications from this connection today. Please try again tomorrow.' });

    const rows = await database('applications?select=id,full_name,email,class_grade,whatsapp,interest,suitability,leadership,created_at', {
      method: 'POST', body: { full_name: fullName, email, class_grade: classGrade, whatsapp, interest, suitability, leadership }, prefer: 'return=representation',
    });
    const saved = rows?.[0];
    if (!saved) throw new Error('Application could not be saved.');

    return reply(201, { ok: true, name: fullName });
  } catch (error) {
    console.error('Application submission failed:', error.message);
    return reply(503, { message: 'The application service is temporarily unavailable. Please try again shortly.' });
  }
};
