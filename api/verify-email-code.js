import crypto from 'node:crypto';

function sign(payload) {
  const secret = process.env.CODE_SECRET || process.env.BREVO_API_KEY || '';
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' });
  const email = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').trim();
  const token = String(req.body?.token || '');
  let data;
  try { data = JSON.parse(Buffer.from(token, 'base64url').toString('utf8')); }
  catch { return res.status(400).json({ ok: false, reason: 'bad_token' }); }
  if (data.email !== email) return res.status(400).json({ ok: false, reason: 'email_mismatch' });
  if (Date.now() > data.exp) return res.status(400).json({ ok: false, reason: 'expired' });
  const expected = sign(`${email}|${code}|${data.exp}`);
  const a = Buffer.from(expected), b = Buffer.from(String(data.codeHash || ''));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(400).json({ ok: false, reason: 'wrong_code' });
  }
  return res.status(200).json({ ok: true, verified: true });
}
