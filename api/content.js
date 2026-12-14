// Site content storage + admin writes for Airdrop Chipset.
//
// Storage: content.json in the public GitHub repo Dropzdao/airdrop-chipset.
// - GET  /api/content  -> current content.json (read via GitHub API when a
//   token is configured, else raw.githubusercontent). No auth: the content
//   is public site data.
// - POST /api/content  -> { idToken, content }. The Google ID token is
//   verified server-side (signature via Google JWKS, aud, iss, exp,
//   email_verified) and only the owner email may write. The write commits
//   content.json through the GitHub Contents API using GITHUB_TOKEN
//   (fine-grained PAT, Contents read/write on this repo only), set as a
//   Vercel env var. Without GITHUB_TOKEN writes return not_configured and
//   nothing is saved.
import crypto from 'node:crypto';

const CLIENT_ID = '244472557514-k241sjt3lhan2qkprv2af9onc8hf282v.apps.googleusercontent.com';
const OWNER_EMAIL = 'dropzdao@gmail.com';
const REPO = 'Dropzdao/airdrop-chipset';
const PATH = 'content.json';
const BRANCH = 'main';

let jwksCache = { at: 0, keys: [] };

async function googleKeys() {
  if (Date.now() - jwksCache.at < 3600_000 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!r.ok) throw new Error('jwks');
  const j = await r.json();
  jwksCache = { at: Date.now(), keys: j.keys || [] };
  return jwksCache.keys;
}

function b64urlJson(part) {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

async function verifyOwner(idToken) {
  if (typeof idToken !== 'string' || idToken.length > 4096) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  let header, payload;
  try { header = b64urlJson(parts[0]); payload = b64urlJson(parts[1]); } catch { return null; }
  if (header.alg !== 'RS256' || !header.kid) return null;
  const keys = await googleKeys();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'));
  if (!ok) return null;
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== CLIENT_ID) return null;
  if (payload.iss !== 'accounts.google.com' && payload.iss !== 'https://accounts.google.com') return null;
  if (!payload.exp || payload.exp < now) return null;
  if (payload.email_verified !== true && payload.email_verified !== 'true') return null;
  if (String(payload.email || '').toLowerCase() !== OWNER_EMAIL) return null;
  return payload;
}

const isHttpsUrl = (v) => typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s"'<>]+$/.test(v);
const cleanStr = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

function cleanItem(it) {
  if (!it || typeof it !== 'object') return null;
  const name = cleanStr(it.name, 80).trim();
  const url = cleanStr(it.url, 500).trim();
  if (!name || (url && !isHttpsUrl(url))) return null;
  const logo = cleanStr(it.logo, 500).trim();
  if (logo && !isHttpsUrl(logo)) return null;
  const id = cleanStr(it.id, 80).replace(/[^a-z0-9-]/gi, '-').toLowerCase() ||
    name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { id, name, url, logo, meta: cleanStr(it.meta, 160), visible: it.visible !== false };
}

function cleanContent(c) {
  if (!c || typeof c !== 'object') return null;
  const sections = {};
  for (const key of ['december', 'bounty', 'endingSoon', 'onchain', 'faucets']) {
    const arr = Array.isArray(c.sections?.[key]) ? c.sections[key] : [];
    if (arr.length > 300) return null;
    sections[key] = arr.map(cleanItem).filter(Boolean);
  }
  const support = (Array.isArray(c.support) ? c.support : []).slice(0, 20).map(cleanItem).filter(Boolean);
  const menuColumns = (Array.isArray(c.menuColumns) ? c.menuColumns : []).slice(0, 30).map(cleanItem).filter(Boolean);
  const links = {};
  for (const key of ['telegramChannel', 'telegramGroup', 'x', 'discord', 'github']) {
    const v = cleanStr(c.links?.[key], 500).trim();
    if (v && !isHttpsUrl(v)) return null;
    links[key] = v;
  }
  const annUrl = cleanStr(c.announcement?.url, 500).trim();
  if (annUrl && !isHttpsUrl(annUrl)) return null;
  const admins = [...new Set((Array.isArray(c.admins) ? c.admins : []).map((e) => String(e || '').trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))].slice(0, 5);
  if (!admins.includes(OWNER_EMAIL)) admins.unshift(OWNER_EMAIL);
  return {
    version: 1,
    admins: admins.slice(0, 5),
    theme: ['light','dark','navy','mono','ocean','emerald','purple','sunset','rose','gold','cyber','forest','midnight-gold','royal-sapphire','emerald-luxe','amethyst','rose-gold','platinum','ocean-glass','sunset-premium','cyber-neon','forest-royal','ruby','pearl'].includes(c.theme) ? c.theme : 'light',
    autoTheme: c.autoTheme !== false,
    pageTitle: cleanStr(c.pageTitle, 120),
    pageHeading: cleanStr(c.pageHeading, 160),
    announcement: { text: cleanStr(c.announcement?.text, 300), url: annUrl, visible: c.announcement?.visible === true },
    links,
    support,
    menuColumns,
    sections,
  };
}

async function readContent() {
  const token = process.env.GITHUB_TOKEN;
  if (token) {
    const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${PATH}?ref=${BRANCH}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'airdrop-chipset' },
    });
    if (r.ok) {
      const j = await r.json();
      return { content: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')), sha: j.sha };
    }
    if (r.status !== 404) throw new Error('github_read_' + r.status);
    return { content: null, sha: null };
  }
  const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/${PATH}`);
  if (!r.ok) return { content: null, sha: null };
  return { content: await r.json(), sha: null };
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const { content } = await readContent();
      res.setHeader('cache-control', 'public, max-age=30, s-maxage=30');
      return res.status(200).json({ ok: true, configured: Boolean(process.env.GITHUB_TOKEN), content });
    } catch {
      return res.status(200).json({ ok: true, configured: Boolean(process.env.GITHUB_TOKEN), content: null });
    }
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' });
  let owner = await verifyOwner(req.body?.idToken).catch(() => null);
  if (!owner && req.body?.adminToken) {
    const [pl, sg] = String(req.body.adminToken).split('.');
    const secret = process.env.CODE_SECRET || process.env.BREVO_API_KEY || '';
    const exp2 = crypto.createHmac('sha256', secret).update(pl || '').digest('base64url');
    if (secret && pl && sg && exp2.length === sg.length && crypto.timingSafeEqual(Buffer.from(exp2), Buffer.from(sg))) {
      try { const d = JSON.parse(Buffer.from(pl, 'base64url').toString('utf8')); if (d.admin && d.email) owner = d; } catch {}
    }
  }
  if (!owner) return res.status(403).json({ ok: false, reason: 'not_owner' });
  const content = cleanContent(req.body?.content);
  const existing = await readContent().catch(() => ({ content: null }));
  const existingAdmins = Array.isArray(existing.content?.admins) ? existing.content.admins.map((e) => String(e).toLowerCase()) : [OWNER_EMAIL];
  const actorEmail = String(owner.email || '').toLowerCase();
  if (actorEmail !== OWNER_EMAIL && !existingAdmins.includes(actorEmail)) return res.status(403).json({ ok: false, reason: 'not_owner' });
  if (content && actorEmail !== OWNER_EMAIL) {
    content.admins = existingAdmins.slice(0, 5);
    if (existing.content?.links) content.links = existing.content.links;
    content.menuColumns = Array.isArray(existing.content?.menuColumns) ? existing.content.menuColumns : [];
    content.theme = existing.content?.theme || 'light';
    content.autoTheme = existing.content?.autoTheme !== false;
    content.pageTitle = existing.content?.pageTitle || '';
    content.pageHeading = existing.content?.pageHeading || '';
  }
  if (!content) return res.status(400).json({ ok: false, reason: 'invalid_content' });
  const token = process.env.GITHUB_TOKEN;
  if (!token) return res.status(503).json({ ok: false, reason: 'not_configured' });
  try {
    const { sha } = await readContent();
    const body = {
      message: 'Admin: update site content',
      content: Buffer.from(JSON.stringify(content, null, 1) + '\n').toString('base64'),
      branch: BRANCH,
    };
    if (sha) body.sha = sha;
    const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${PATH}`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'airdrop-chipset' },
      body: JSON.stringify(body),
    });
    if (!r.ok) return res.status(502).json({ ok: false, reason: 'github_write_' + r.status });
    const newAdmins = actorEmail === OWNER_EMAIL ? content.admins.filter((e) => e !== OWNER_EMAIL && !existingAdmins.includes(e)) : [];
    if (newAdmins.length && process.env.BREVO_API_KEY) {
      await Promise.allSettled(newAdmins.map((email) => { const nick = email.split('@')[0]; return fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Airdrop Chipset', email: process.env.BREVO_SENDER_EMAIL || OWNER_EMAIL },
          to: [{ email }],
          subject: 'You are now an admin of Airdrop Chipset',
          textContent: `Hello ${nick},\n\nThe Owner has added ${email} as an admin of Airdrop Chipset. Sign in with ${email}, open the menu, and choose Admin to start.\n\nOpen web app Airdrop Chipset: https://airdrop-chipset.vercel.app/`,
          htmlContent: `<p>Hello <b>${nick}</b>,</p><p>The Owner has added <b>${email}</b> as an admin of Airdrop Chipset. Sign in with <b>${email}</b>, open the menu, and choose Admin to start.</p>` + '<p><a href="https://airdrop-chipset.vercel.app/" style="display:inline-block;background:#16233f;color:#fff;border-radius:999px;padding:10px 16px;text-decoration:none;font-weight:700">Open web app Airdrop Chipset</a></p>',
        }),
      }); }));
    }
    return res.status(200).json({ ok: true, notifiedAdmins: newAdmins });
  } catch {
    return res.status(502).json({ ok: false, reason: 'write_failed' });
  }
}
