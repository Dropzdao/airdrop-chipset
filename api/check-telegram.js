export default async function handler(req, res) {
  const username = String(req.query.username || '').replace(/^@/, '').trim();
  if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(username) || username.includes('__') || username.endsWith('_')) {
    return res.status(200).json({ registered: false, reason: 'invalid_format' });
  }
  try {
    let html = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch('https://t.me/' + encodeURIComponent(username), {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
          redirect: 'follow',
        });
        html = await r.text();
        if (html) break;
      } catch (e) {
        if (attempt === 1) throw e;
      }
    }
    const titleMatch = html.match(/property="og:title" content="([^"]*)"/);
    const title = titleMatch ? titleMatch[1] : '';
    // t.me serves a generic page for unregistered usernames too, with
    // og:title "Telegram: Contact @<username>" and no tgme_page_title
    // block. A registered user/channel/bot page carries the real display
    // name as og:title plus a tgme_page_title block.
    const isGenericPage = /^Telegram: Contact @/i.test(title);
    const hasProfileTitle = html.includes('class="tgme_page_title"');
    if (!title) {
      return res.status(200).json({ registered: null, reason: 'check_failed' });
    }
    const registered = !isGenericPage && hasProfileTitle;
    return res.status(200).json({ registered });
  } catch (e) {
    return res.status(200).json({ registered: null, reason: 'check_failed' });
  }
}
