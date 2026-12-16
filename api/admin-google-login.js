import crypto from 'node:crypto';
import { notifyAdminLogin } from './_notify-admin.js';

const CLIENT_ID = '244472557514-k241sjt3lhan2qkprv2af9onc8hf282v.apps.googleusercontent.com';
const OWNER_EMAIL = 'dropzdao@gmail.com';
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
  return payload;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, reason: 'method' });
  const secret = process.env.CODE_SECRET || process.env.BREVO_API_KEY || '';
  if (!secret) return res.status(503).json({ ok: false, reason: 'not_configured' });
  const owner = await verifyOwner(req.body?.idToken).catch(() => null);
  if (!owner) return res.status(403).json({ ok: false, reason: 'not_owner' });
  const email = String(owner.email || '').toLowerCase();
  if (email !== OWNER_EMAIL) {
    let admins = [];
    try { const r = await fetch('https://raw.githubusercontent.com/Dropzdao/airdrop-chipset/main/content.json'); const j = await r.json(); admins = Array.isArray(j.admins) ? j.admins.map((e) => String(e).toLowerCase()) : []; } catch {}
    if (!admins.includes(email)) return res.status(403).json({ ok: false, reason: 'not_owner' });
  }
  const exp = Date.now() + 10 * 365 * 24 * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ email, exp, admin: true })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  await notifyAdminLogin(email, 'Google');
  return res.status(200).json({ ok: true, adminToken: payload + '.' + signature });
}
