export default async function handler(req, res) {
  const username = String(req.query.username || '').replace(/^@/, '').trim();
  if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(username) || username.includes('__') || username.endsWith('_')) {
    return res.status(200).json({ registered: false, reason: 'invalid_format' });
  }
  try {
    const r = await fetch('https://t.me/' + encodeURIComponent(username), {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      redirect: 'follow',
    });
    const html = await r.text();
    const registered = /property="og:title" content="[^"]+"/.test(html);
    return res.status(200).json({ registered });
  } catch (e) {
    return res.status(200).json({ registered: null, reason: 'check_failed' });
  }
}
