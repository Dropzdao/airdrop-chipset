import crypto from 'node:crypto';
const OWNER_EMAIL = 'dropzdao@gmail.com';
const REPO = 'Dropzdao/airdrop-chipset';
export const config = { api: { bodyParser: { sizeLimit: '15mb' } } };
async function admins() {
  try {
    const r = await fetch('https://raw.githubusercontent.com/Dropzdao/airdrop-chipset/main/content.json');
    const j = await r.json();
    return Array.isArray(j.admins) ? j.admins.map((e) => String(e).toLowerCase()) : [OWNER_EMAIL];
  } catch { return [OWNER_EMAIL]; }
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' });
  const [pl, sg] = String(req.body?.adminToken || '').split('.');
  const secret = process.env.CODE_SECRET || process.env.BREVO_API_KEY || '';
  const exp = crypto.createHmac('sha256', secret).update(pl || '').digest('base64url');
  let actor = null;
  if (secret && pl && sg && exp.length === sg.length && crypto.timingSafeEqual(Buffer.from(exp), Buffer.from(sg))) {
    try { const d = JSON.parse(Buffer.from(pl, 'base64url').toString('utf8')); if (d.admin && d.email) actor = String(d.email).toLowerCase(); } catch {}
  }
  if (!actor || (actor !== OWNER_EMAIL && !(await admins()).includes(actor))) return res.status(403).json({ ok: false, reason: 'not_admin' });
  const data = String(req.body?.dataBase64 || '');
  const type = String(req.body?.type || '');
  if (!/^video\/(mp4|webm)$/.test(type)) return res.status(400).json({ ok: false, reason: 'bad_type' });
  if (!data || data.length > 14_000_000) return res.status(400).json({ ok: false, reason: 'too_large' });
  const token = process.env.GITHUB_TOKEN;
  if (!token) return res.status(503).json({ ok: false, reason: 'not_configured' });
  const headers = { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'airdrop-chipset' };
  const cur = await fetch(`https://api.github.com/repos/${REPO}/contents/opening.mp4?ref=main`, { headers });
  const sha = cur.ok ? (await cur.json()).sha : undefined;
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/opening.mp4`, {
    method: 'PUT', headers,
    body: JSON.stringify({ message: 'Admin: update banner video', content: data, branch: 'main', sha }),
  });
  if (!r.ok) return res.status(502).json({ ok: false, reason: 'github_write_' + r.status });
  return res.status(200).json({ ok: true });
}
