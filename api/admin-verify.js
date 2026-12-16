import crypto from 'node:crypto';

const OWNER_EMAIL = 'dropzdao@gmail.com';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' });
  const secret = process.env.CODE_SECRET || process.env.BREVO_API_KEY || '';
  if (!secret) return res.status(503).json({ ok: false, reason: 'not_configured' });
  const [pl, sg] = String(req.body?.adminToken || '').split('.');
  if (!pl || !sg) return res.status(403).json({ ok: false, reason: 'not_admin' });
  const expected = crypto.createHmac('sha256', secret).update(pl).digest('base64url');
  if (expected.length !== sg.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sg))) {
    return res.status(403).json({ ok: false, reason: 'not_admin' });
  }
  let data;
  try { data = JSON.parse(Buffer.from(pl, 'base64url').toString('utf8')); } catch {
    return res.status(403).json({ ok: false, reason: 'not_admin' });
  }
  const email = String(data.email || '').toLowerCase();
  if (!data.admin || !email || (data.exp && Date.now() > data.exp)) {
    return res.status(403).json({ ok: false, reason: 'not_admin' });
  }
  if (email !== OWNER_EMAIL) {
    let admins = [];
    try {
      const r = await fetch('https://raw.githubusercontent.com/Dropzdao/airdrop-chipset/main/content.json');
      const j = await r.json();
      admins = Array.isArray(j.admins) ? j.admins.map((e) => String(e).toLowerCase()) : [];
    } catch {}
    if (!admins.includes(email)) return res.status(403).json({ ok: false, reason: 'not_admin' });
  }
  return res.status(200).json({ ok: true, email, isOwner: email === OWNER_EMAIL });
}
