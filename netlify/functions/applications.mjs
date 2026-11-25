import { createHash } from 'node:crypto';
import { database, env, readJson, reply, safeText, wordCount, escapeHtml } from './_shared.mjs';

const interests = new Set(['Computer Science', 'Accounting', 'Economics', 'Business', 'Finance']);

export const handler = async event => {
  if (event.httpMethod !== 'POST') return reply(405, { message: 'Method not allowed.' });
  let application;
  try { application = await readJson(event); }
  catch (error) { return reply(400, { message: error.message }); }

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

    const { OWNER_EMAIL, RESEND_API_KEY, RESEND_FROM_EMAIL } = process.env;
    if (!OWNER_EMAIL || !RESEND_API_KEY || !RESEND_FROM_EMAIL) {
      return reply(202, { ok: true, name: fullName, notificationSent: false, message: 'Application saved. Owner email notification is not configured yet.' });
    }

    const html = `<h2>New CodeBridge application</h2><p><b>Name:</b> ${escapeHtml(fullName)}</p><p><b>Email:</b> ${escapeHtml(email)}</p><p><b>Class/grade:</b> ${escapeHtml(classGrade)}</p><p><b>Area:</b> ${escapeHtml(interest)}</p><p><b>WhatsApp:</b> ${escapeHtml(whatsapp)}</p><h3>Skills and experience</h3><p>${escapeHtml(suitability).replace(/\n/g, '<br>')}</p><h3>Why they want to join</h3><p>${escapeHtml(leadership).replace(/\n/g, '<br>')}</p><p>Submission ID: ${saved.id}</p>`;
    const mail = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: RESEND_FROM_EMAIL, to: [OWNER_EMAIL], reply_to: email, subject: `CodeBridge application: ${fullName}`, html }),
    });
    if (!mail.ok) {
      await database(`applications?id=eq.${saved.id}`, { method: 'PATCH', body: { notification_sent: false } });
      return reply(202, { ok: true, name: fullName, notificationSent: false, message: 'Application saved. Email notification could not be sent; the administrator can review it in the dashboard.' });
    }
    await database(`applications?id=eq.${saved.id}`, { method: 'PATCH', body: { notification_sent: true } });
    return reply(200, { ok: true, name: fullName, notificationSent: true });
  } catch (error) {
    console.error('Application submission failed:', error.message);
    return reply(503, { message: 'The application service is temporarily unavailable. Please try again shortly.' });
  }
};
