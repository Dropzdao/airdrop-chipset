import crypto from 'node:crypto';

const cooldown = new Map();

function sign(payload) {
  const secret = process.env.CODE_SECRET || process.env.BREVO_API_KEY || '';
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' });
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)) {
    return res.status(400).json({ ok: false, reason: 'invalid_email' });
  }
  if (!process.env.BREVO_API_KEY) {
    return res.status(503).json({ ok: false, reason: 'not_configured' });
  }
  const now = Date.now();
  const last = cooldown.get(email) || 0;
  if (now - last < 60_000) return res.status(429).json({ ok: false, reason: 'cooldown' });
  cooldown.set(email, now);

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const exp = now + 10 * 60_000;
  const codeHash = sign(`${email}|${code}|${exp}`);
  const token = Buffer.from(JSON.stringify({ email, exp, codeHash })).toString('base64url');

  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Airdrop Chipset', email: process.env.BREVO_SENDER_EMAIL || 'dropzdao@gmail.com' },
      to: [{ email }],
      subject: 'Your Airdrop Chipset verification code',
      textContent: `Your verification code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`,
    }),
  });
  if (!r.ok) return res.status(502).json({ ok: false, reason: 'send_failed' });
  return res.status(200).json({ ok: true, token, expiresInSeconds: 600 });
}
