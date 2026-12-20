/* Airdrop Chipset site content + admin panel.
   Public: loads /api/content and re-renders editable sections.
   Admin: open /#/admin, sign in with the owner Gmail, edit, save.
   Saves are verified server-side in api/content.js. */
(function () {
  'use strict';
  var CLIENT_ID = '244472557514-k241sjt3lhan2qkprv2af9onc8hf282v.apps.googleusercontent.com';
  var OWNER = 'dropzdao@gmail.com';
  var SECTIONS = [
    { key: 'december', label: 'Draft list project', sel: 'section[aria-label="Airdrop Chipset Web App"]', list: 'ul.proj-grid', kind: 'tile' },
    { key: 'bounty', label: 'Bug Bounty', sel: 'section[aria-label="Bug bounty platforms"]', list: 'ul.proj-grid', kind: 'tile' },
    { key: 'endingSoon', label: 'Ending Soon', sel: null, list: 'ul.proj-grid', kind: 'tile' },
    { key: 'onchain', label: 'Onchain Networks', sel: 'section[aria-label="Onchain networks"]', list: 'ul.chain-list', kind: 'chain' },
    { key: 'faucets', label: 'Faucets', sel: 'section[aria-label="Testnet faucets"]', list: 'ul.drop-list', kind: 'faucet' }
  ];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function slug(n) { return String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'; }

  /* ---- capture original logos so saved content can reference them by id ---- */
  var origLogo = {};
  function captureLogos() {
    SECTIONS.forEach(function (sec) {
      if (!sec.sel) return;
      var root = document.querySelector(sec.sel);
      if (!root) return;
      root.querySelectorAll('li').forEach(function (li) {
        var img = li.querySelector('img');
        var nameEl = li.querySelector('.proj-name, .drop-name, span');
        if (img && nameEl) origLogo[sec.key + ':' + slug(nameEl.textContent.trim())] = img.src;
      });
    });
    document.querySelectorAll('.foot-contact-list a').forEach(function (a) {
      var img = a.querySelector('img');
      var m = /t\.me\/([A-Za-z0-9_]+)/.exec(a.href || '');
      if (img && m) origLogo['support:' + slug(m[1])] = img.src;
    });
  }
  /* ---- automatic logo: take the project's own favicon from its site ---- */
  function autoLogoCandidates(url) {
    var out = [];
    try {
      var u = new URL(String(url || ''));
      if (u.protocol !== 'https:') return out;
      var hosts = [u.hostname];
      var parts = u.hostname.split('.');
      while (parts.length > 2) { parts = parts.slice(1); hosts.push(parts.join('.')); }
      ['/favicon.svg', '/favicon.ico', '/apple-touch-icon.png', '/favicon.png'].forEach(function (path) {
        hosts.forEach(function (h) { out.push('https://' + h + path); });
      });
    } catch (e) {}
    return out;
  }
  function probeImage(src) {
    return new Promise(function (resolve) {
      var img = new Image(), done = false;
      var finish = function (ok) { if (!done) { done = true; resolve(ok ? src : ''); } };
      img.onload = function () { finish(img.naturalWidth > 0); };
      img.onerror = function () { finish(false); };
      setTimeout(function () { finish(false); }, 5000);
      img.src = src;
    });
  }
  function findAutoLogo(url) {
    var candidates = autoLogoCandidates(url);
    var step = function (i) {
      if (i >= candidates.length) return Promise.resolve('');
      return probeImage(candidates[i]).then(function (found) { return found || step(i + 1); });
    };
    return step(0);
  }
  function logoFor(secKey, item) {
    if (item.logo) return item.logo;
    var orig = origLogo[secKey + ':' + item.id] || origLogo[secKey + ':' + slug(item.name)];
    if (orig) return orig;
    if (secKey === 'support') return '';
    var auto = autoLogoCandidates(item.url);
    return auto.length ? auto[0] : '';
  }
  /* If a logo image fails to load, walk the automatic candidates for that site. */
  document.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG' || !img.dataset || !img.dataset.logoFallbacks) return;
    var rest = [];
    try { rest = JSON.parse(img.dataset.logoFallbacks); } catch (err) {}
    if (rest.length) { img.dataset.logoFallbacks = JSON.stringify(rest.slice(1)); img.src = rest[0]; }
    else { img.removeAttribute('data-logo-fallbacks'); img.style.display = 'none'; }
  }, true);

  function itemHtml(sec, item) {
    var logo = logoFor(sec.key, item);
    var fallbacks = autoLogoCandidates(item.url).filter(function (c) { return c !== logo; });
    var img = logo ? '<img class="' + (sec.kind === 'chain' ? 'chain-logo' : sec.kind === 'faucet' ? 'drop-logo' : 'proj-logo') + '" src="' + esc(logo) + '"' + (fallbacks.length ? ' data-logo-fallbacks="' + esc(JSON.stringify(fallbacks)) + '"' : '') + ' width="40" height="40" alt="' + esc(item.name) + ' logo" loading="lazy" />' : '';
    if (sec.kind === 'faucet') {
      return '<li class="drop-item drop-item-faucet">' + img + '<div class="drop-main"><div class="drop-name">' + esc(item.name) +
        '</div>' + (item.meta ? '<div class="drop-meta">' + esc(item.meta) + '</div>' : '') + '</div>' +
        (item.url ? '<a class="faucet-btn" href="' + esc(item.url) + '" target="_blank" rel="noopener" aria-label="' + esc(item.name) + ' faucet (opens in a new tab)"><svg class="faucet-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8.5 7H17v8.5"/></svg></a>' : '') + '</li>';
    }
    if (sec.kind === 'chain') {
      return '<li><a class="chain-link" href="' + esc(item.url || '#') + '" target="_blank" rel="noopener" aria-label="' + esc(item.name) + ' explorer (opens in a new tab)">' + img +
        '<span style="font-weight:700;color:#16233f">' + esc(item.name) + '</span></a></li>';
    }
    return '<li><a class="proj-tile" href="' + esc(item.url || '#') + '" target="_blank" rel="noopener" aria-label="' + esc(item.name) + ' official site (opens in a new tab)">' + img +
      '<span class="proj-name">' + esc(item.name) + '</span></a></li>';
  }

  function applyContent(c) {
    if (!c || !c.sections) return;
    SECTIONS.forEach(function (sec) {
      var items = (c.sections[sec.key] || []).filter(function (i) { return i.visible !== false; });
      var root = sec.sel ? document.querySelector(sec.sel) : document.getElementById('endingSoonSec');
      if (sec.key === 'endingSoon' && !root && items.length) {
        var bounty = document.querySelector('section[aria-label="Bug bounty platforms"]');
        if (!bounty) return;
        root = document.createElement('section');
        root.className = 'drop-sec tab-pane'; root.id = 'endingSoonSec';
        root.setAttribute('data-tab', 'airdrop'); root.setAttribute('aria-label', 'Ending soon');
        root.innerHTML = '<h4>Ending Soon <span class="count"></span></h4><ul class="proj-grid"></ul>';
        bounty.parentNode.insertBefore(root, bounty.nextSibling);
      }
      if (!root) return;
      if (sec.key === 'endingSoon') root.style.display = items.length ? '' : 'none';
      var ul = root.querySelector(sec.list);
      if (ul) ul.innerHTML = items.map(function (i) { return itemHtml(sec, i); }).join('');
      var count = root.querySelector('h4 .count');
      if (count) count.textContent = items.length;
    });
    if (Array.isArray(c.support)) {
      document.querySelectorAll('.foot-contact-list').forEach(function (ul) {
        ul.innerHTML = c.support.filter(function (i) { return i.visible !== false; }).map(function (i) {
          var logo = logoFor('support', i);
          return '<li><a href="' + esc(i.url || '#') + '" target="_blank" rel="noopener" aria-label="Contact ' + esc(i.name) + ' on Telegram" title="Telegram">' +
            (logo ? '<img class="tg-avatar" src="' + esc(logo) + '" width="48" height="48" alt="" aria-hidden="true" />' : esc(i.name)) + '</a></li>';
        }).join('');
      });
    }
    if (Array.isArray(c.support)) {
      var sdl = document.getElementById('supportDetailList');
      if (sdl) sdl.innerHTML = c.support.filter(function (i) { return i.visible !== false && i.name; }).map(function (i) {
        var username = String(i.url || '').replace(/^https?:\/\/t\.me\//, '').replace(/\/$/, '');
        var logo = logoFor('support', i) || (username ? 'https://t.me/i/userpic/320/' + encodeURIComponent(username) + '.jpg' : '');
        return '<a href="' + esc(i.url || '#') + '" target="_blank" rel="noopener" aria-label="Contact ' + esc(i.name) + ' on Telegram">' + (logo ? '<img src="' + esc(logo) + '" alt="">' : '') + '</a>';
      }).join('');
    }
    if (c.links) {
      var setHref = function (sel, url) { if (url) document.querySelectorAll(sel).forEach(function (a) { a.href = url; }); };
      setHref('.foot-social a[title="X"]', c.links.x);
      setHref('.foot-social a[title="GitHub"]', c.links.github);
      setHref('.foot-social a[title="Discord"]', c.links.discord);
      setHref('[data-community-link="telegram"]', c.links.telegramChannel);
      setHref('[data-community-link="x"]', c.links.x);
      setHref('[data-community-link="discord"]', c.links.discord);
      setHref('[data-community-link="github"]', c.links.github);
      document.querySelectorAll('a').forEach(function (a) {
        if (/Open Telegram Channel/.test(a.textContent) && c.links.telegramChannel) a.href = c.links.telegramChannel;
      });
    }
    if (Array.isArray(c.menuColumns)) {
      var mc = document.getElementById('menuColumns');
      if (mc) {
        mc.innerHTML = c.menuColumns.filter(function (i) { return i.visible !== false && i.name; }).map(function (i) {
          if (!i.url && !i.meta) return '<div style="padding:10px 4px 2px;font-weight:900;color:#16233f">' + esc(i.name) + '</div>';
          return '<button type="button" data-menucol="' + esc(i.id || slug(i.name)) + '" style="display:flex;align-items:center;justify-content:space-between;width:100%;min-height:78px;margin:0;padding:15px 17px;border:1px solid #dfe8f5;border-radius:20px;background:#ffffff;color:#16233f;font:inherit;font-size:17px;font-weight:800;text-align:left;cursor:pointer;box-shadow:0 5px 18px rgba(22,35,63,.05)"><span>' + esc(i.name) + '</span><span aria-hidden="true" style="font-size:26px;color:#94a3b8">›</span></button>';
        }).join('');
        mc.querySelectorAll('[data-menucol]').forEach(function (b) {
          b.onclick = function () {
            var item = c.menuColumns.filter(function (i) { return (i.id || slug(i.name)) === b.dataset.menucol; })[0];
            document.body.classList.add('pane-open'); document.querySelectorAll('.tab-pane').forEach(function (x) { x.style.display = 'none'; });
            var pane = document.querySelector('[data-tab="menucol"]');
            if (!pane) { pane = document.createElement('section'); pane.className = 'drop-sec tab-pane'; pane.dataset.tab = 'menucol'; var mp = document.getElementById('menuPanel'); if (mp) mp.appendChild(pane); }
            pane.innerHTML = '<h4>' + esc(item.name) + '</h4>' + String(item.meta || '').split(/\n\s*\n/).map(function (para) { return '<p>' + esc(para).replace(/\n/g, '<br>') + '</p>'; }).join('');
            pane.style.display = ''; window.scrollTo(0, 0);
          };
        });
      }
    }
    if (c.pageTitle) document.title = c.pageTitle;
    if (c.pageHeading) { var h1 = document.querySelector('.hero h1'); if (h1) h1.textContent = c.pageHeading; }
    var premiumThemes = ['midnight-gold','royal-sapphire','emerald-luxe','amethyst','rose-gold','platinum','ocean-glass','sunset-premium','cyber-neon','forest-royal','ruby','pearl'];
    var theme = c.autoTheme !== false ? premiumThemes[Math.floor((Date.now() + 7 * 3600000) / 86400000) % premiumThemes.length] : (['light','dark','navy','mono','ocean','emerald','purple','sunset','rose','gold','cyber','forest','midnight-gold','royal-sapphire','emerald-luxe','amethyst','rose-gold','platinum','ocean-glass','sunset-premium','cyber-neon','forest-royal','ruby','pearl'].includes(c.theme) ? c.theme : 'light');
    document.body.dataset.siteTheme = theme;try{localStorage.setItem('chipset-theme',theme);}catch(e){}
    var themeStyle = document.getElementById('siteThemeStyle');
    if (!themeStyle) { themeStyle = document.createElement('style'); themeStyle.id = 'siteThemeStyle'; document.head.appendChild(themeStyle); }
    var palettes = { dark:['#0b1220','#111827','#334155'], navy:['#0f1f3d','#16233f','#2563eb'], mono:['#111111','#000000','#737373'], ocean:['#082f49','#082f49','#06b6d4'], emerald:['#052e22','#052e22','#10b981'], purple:['#2e1065','#2e1065','#8b5cf6'], sunset:['#431407','#431407','#f97316'], rose:['#4c0519','#4c0519','#f43f5e'], gold:['#451a03','#451a03','#f59e0b'], cyber:['#020617','#020617','#22d3ee'], forest:['#052e16','#052e16','#65a30d'], 'midnight-gold':['#050505','#050505','#d4af37'], 'royal-sapphire':['#071633','#071633','#3b82f6'], 'emerald-luxe':['#022c22','#022c22','#34d399'], amethyst:['#1e1033','#1e1033','#a78bfa'], 'rose-gold':['#2b1116','#2b1116','#fda4af'], platinum:['#111827','#111827','#e5e7eb'], 'ocean-glass':['#042f3e','#042f3e','#22d3ee'], 'sunset-premium':['#2a1207','#2a1207','#fb923c'], 'cyber-neon':['#020617','#020617','#22d3ee'], 'forest-royal':['#071f12','#071f12','#84cc16'], ruby:['#2a0710','#2a0710','#fb7185'], pearl:['#f8fafc','#f8fafc','#cbd5e1'] };
    var pal = palettes[theme];
    var heroText = theme === 'pearl' ? '#16233f' : '#fff';
    themeStyle.textContent = pal ? 'body{background:' + pal[0] + '!important}.hero{background:linear-gradient(135deg,' + pal[1] + ',' + pal[2] + ')!important;color:' + heroText + '!important}.hero h1,.hero p{color:' + heroText + '!important}' : '';
    var ann = c.announcement;
    var bar = document.getElementById('siteAnnouncement');
    if (ann && ann.visible && ann.text) {
      if (!bar) {
        bar = document.createElement('div'); bar.id = 'siteAnnouncement';
        bar.style.cssText = 'position:relative;z-index:60;background:#16233f;color:#fff;text-align:center;padding:10px 16px;font-weight:600;font-size:14px';
        document.body.insertBefore(bar, document.body.firstChild);
      }
      bar.innerHTML = ann.url ? '<a href="' + esc(ann.url) + '" target="_blank" rel="noopener" style="color:#fff;text-decoration:underline">' + esc(ann.text) + '</a>' : esc(ann.text);
      bar.style.display = '';
    } else if (bar) bar.style.display = 'none';
  }

  /* ---- defaults from current DOM (fallback + admin starting point) ---- */
  function defaultsFromDom() {
    var c = { version: 1, announcement: { text: '', url: '', visible: false },
      links: { telegramChannel: 'https://t.me/airdropchipset', telegramGroup: '', x: 'https://x.com/dzao_web3', discord: '', github: 'https://github.com/Dropzdao' },
      support: [], sections: {}, menuColumns: [] };
    SECTIONS.forEach(function (sec) {
      c.sections[sec.key] = [];
      if (!sec.sel) return;
      var root = document.querySelector(sec.sel);
      if (!root) return;
      root.querySelectorAll('li').forEach(function (li) {
        var a = li.querySelector('a[href]');
        var nameEl = li.querySelector('.proj-name, .drop-name, span');
        var metaEl = li.querySelector('.drop-meta');
        if (!nameEl) return;
        var name = nameEl.textContent.trim();
        c.sections[sec.key].push({ id: slug(name), name: name, url: a ? a.href : '', logo: '', meta: metaEl ? metaEl.textContent.trim() : '', visible: true });
      });
    });
    var seen = {};
    document.querySelectorAll('.foot-contact-list a').forEach(function (a) {
      var m = /t\.me\/([A-Za-z0-9_]+)/.exec(a.href || '');
      if (m && !seen[m[1]]) { seen[m[1]] = 1; c.support.push({ id: slug(m[1]), name: m[1], url: a.href, logo: '', meta: '', visible: true }); }
    });
    return c;
  }

  captureLogos();
  var currentContent = null;
  fetch('/api/content',{cache:'no-store'}).then(function (r) { return r.json(); }).then(function (j) {
    if (j && j.content) { currentContent = j.content; applyContent(j.content); }
  }).catch(function () { /* fallback: static HTML stays */ });

  /* ================= ADMIN PANEL ================= */
  var idToken = null, adminToken = null, draft = null, activeTab = 'december', pendingSave = false, gisReady = false, gisLoading = false, authRetried = false, verifiedEmail = '', verifiedOwner = false;try{adminToken=localStorage.getItem('chipset-admin-token')||null;idToken=localStorage.getItem('chipset-admin-idtoken')||null;
    var _cur=String(localStorage.getItem('chipset-email')||'').toLowerCase();
    if(adminToken&&_cur){var _td=JSON.parse(atob(adminToken.split('.')[0].replace(/-/g,'+').replace(/_/g,'/')));if(String(_td.email||'').toLowerCase()!==_cur){adminToken=null;idToken=null;localStorage.removeItem('chipset-admin-token');localStorage.removeItem('chipset-admin-idtoken');}}
  }catch(e){}
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function openAdmin() {
    if (document.getElementById('adminPanel')) return;
    draft = JSON.parse(JSON.stringify(currentContent || defaultsFromDom()));
    fetch('/api/content',{cache:'no-store'}).then(function(r){return r.json();}).then(function(j){if(j&&j.content){currentContent=j.content;draft=JSON.parse(JSON.stringify(j.content));if(((draft.admins)||[]).map(function(x){return String(x).toLowerCase();}).indexOf(String(localStorage.getItem('chipset-email')||'').toLowerCase())>=0)showEditor();renderEditor();}}).catch(function(){});
    var panel = el('<div id="adminPanel" style="position:fixed;inset:0;z-index:9999;background:#f4f7fc;overflow:auto;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;color:#16233f">' +
      '<style>#adminPanel input[type=text],#adminPanel input[type=url]{width:100%;padding:9px 11px;border:1px solid #d7e0ec;border-radius:10px;font-size:14px;box-sizing:border-box;background:#fff}' +
      '#adminPanel button{cursor:pointer}#adminPanel .adm-tab{padding:9px 13px;border-radius:999px;border:1px solid #d7e0ec;background:#fff;font-weight:700;font-size:13px;white-space:nowrap}' +
      '#adminPanel .adm-tab.on{background:#16233f;color:#fff}#adminPanel .adm-item{background:#fff;border:1px solid #e2eaf4;border-radius:14px;padding:12px;margin:0 0 10px}' +
      '#adminPanel label{font-size:11px;font-weight:700;color:#5b6b82;display:block;margin:8px 0 3px}</style>' +
      '<div style="max-width:760px;margin:0 auto;padding:18px 14px 90px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="margin:0;font-size:22px">Admin Panel</h2>' +
      '<span id="admWho" style="color:#5b6b82;font-size:12px;font-weight:700"></span><button id="admClose" style="padding:9px 14px;border-radius:999px;border:1px solid #d7e0ec;background:#fff;font-weight:700">Close</button></div>' +
      '<div id="admLogin" style="display:none"></div>' +
      '<div style="display:none;margin:16px 0;padding:14px;background:#fff;border:1px solid #e2eaf4;border-radius:14px"><b>Or log in with an email code</b><p style="color:#5b6b82;font-size:13px">A code is sent to the owner Gmail.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="admSendCode" style="padding:11px 16px;border-radius:999px;border:0;background:#16233f;color:#fff;font-weight:800">Send code</button><input id="admCode" inputmode="numeric" maxlength="6" placeholder="6-digit code" style="width:150px;padding:11px 14px;border:1px solid #d7e0ec;border-radius:999px"><button id="admVerifyCode" style="padding:11px 16px;border-radius:999px;border:0;background:#16233f;color:#fff;font-weight:800">Verify</button></div></div><div id="admStatus" style="margin:12px 0;font-size:14px;font-weight:600"></div>' +
      '<div id="admBody" style="display:none"></div></div>' +
      '<div id="admSaveBar" style="display:none;position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #e2eaf4;padding:12px 14px">' +
      '<div style="max-width:760px;margin:0 auto"><button id="admSave" style="width:100%;padding:15px;border:0;border-radius:14px;background:#16233f;color:#fff;font-weight:800;font-size:16px">Save changes</button></div></div></div>');
    document.body.appendChild(panel);
    panel.querySelector('#admClose').onclick = function () { location.hash = ''; location.reload(); };
    renderEditor();
    var codeToken='';
    panel.querySelector('#admSendCode').onclick=function(){status('Sending code...',true);fetch('/api/send-email-code',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:OWNER})}).then(function(r){return r.json();}).then(function(d){if(d.ok){codeToken=d.token;status('A code is sent to the owner Gmail.',true);}else status('Could not send the code.',false);}).catch(function(){status('Could not send the code.',false);});};
    panel.querySelector('#admVerifyCode').onclick=function(){var code=panel.querySelector('#admCode').value.trim();fetch('/api/admin-email-login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:OWNER,code:code,token:codeToken})}).then(function(r){return r.json();}).then(function(d){if(d.ok){adminToken=d.adminToken;try{localStorage.setItem('chipset-admin-token',adminToken);}catch(e){}status('',true);document.getElementById('admBody').style.display='';verifyAdminSession();}else status('Wrong or expired code.',false);}).catch(function(){status('Verification failed.',false);});};
    showEditor();verifyAdminSession();if(adminToken){status('',true);}else if(ownerKnown()){status('Activating the admin session from the signed-in account...',true);}if(!adminToken)loadGis();
  }
  function status(msg, ok) {
    var s = document.getElementById('admStatus');
    if (s) { s.textContent = msg; s.style.color = ok ? '#0a7d4f' : '#b3261e'; }
  }
  function ownerKnown() {
    try { return localStorage.getItem('chipset-email') === OWNER || localStorage.getItem('chipset-recovery-gmail') === OWNER; } catch (e) { return false; }
  }
  function isOwnerAdmin() { return verifiedOwner === true; }
  function verifyAdminSession() {
    verifiedEmail = ''; verifiedOwner = false;
    if (!adminToken) { renderEditor(); return Promise.resolve(false); }
    return fetch('/api/admin-verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ adminToken: adminToken }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok) {
          verifiedEmail = String(d.email || '').toLowerCase();
          verifiedOwner = d.isOwner === true;
          try { localStorage.setItem('chipset-email', verifiedEmail); } catch (e) {}
          var who = document.getElementById('admWho'); if (who) who.textContent = verifiedEmail;
          showEditor(); renderEditor(); return true;
        }
        adminToken = null; verifiedEmail = ''; verifiedOwner = false;
        try { localStorage.removeItem('chipset-admin-token'); } catch (e) {}
        renderEditor(); return false;
      })
      .catch(function () { verifiedOwner = false; renderEditor(); return false; });
  }
  function showEditor() {
    var body = document.getElementById('admBody'), bar = document.getElementById('admSaveBar');
    if (body) body.style.display = '';
    if (bar) bar.style.display = '';
  }
  function storeAdminToken(token) {
    adminToken = token;
    try { localStorage.setItem('chipset-admin-token', token); } catch (e) {}
    showEditor(); verifyAdminSession();
  }
  function exchangeCredential(credential) {
    return fetch('/api/admin-google-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: credential }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.ok && d.adminToken) { storeAdminToken(d.adminToken); return true; } return false; })
      .catch(function () { return false; });
  }
  function handleAdminCredential(resp) {
    if (!resp || !resp.credential) return;
    try {
      var p = JSON.parse(atob(resp.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      var _em=String(p.email || '').toLowerCase(); var _adm=(draft&&draft.admins)||[OWNER];
      if (_adm.map(function(x){return String(x).toLowerCase();}).indexOf(_em)<0) { status('The active Google account is not an admin account.', false); pendingSave = false; return; }
      try{localStorage.setItem('chipset-email',_em);if(adminToken){var _od=JSON.parse(atob(adminToken.split('.')[0].replace(/-/g,'+').replace(/_/g,'/')));if(String(_od.email||'').toLowerCase()!==_em){adminToken=null;verifiedEmail='';verifiedOwner=false;localStorage.removeItem('chipset-admin-token');renderEditor();}}}catch(e){}
    } catch (e) { /* server tetap memverifikasi */ }
    idToken = resp.credential;
    try { localStorage.setItem('chipset-admin-idtoken', idToken); } catch (e) {}
    exchangeCredential(idToken).then(function (ok) {
      if (!ok) { status('The admin session could not be activated from this Google account.', false); pendingSave = false; return; }
      status('', true);
      if (pendingSave) { pendingSave = false; saveContent(); }
    });
  }
  function promptGoogle() {
    if (!gisReady || !window.google || !window.google.accounts) { loadGis(); return; }
    status('Activating the admin session from the signed-in account...', true);
    window.google.accounts.id.prompt(function (n) {
      if (n.isNotDisplayed() || n.isSkippedMoment()) {
        var nonce = Math.random().toString(36).slice(2) + Date.now();
        location.href = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(CLIENT_ID) + '&redirect_uri=' + encodeURIComponent('https://airdrop-chipset.vercel.app/') + '&response_type=id_token&scope=' + encodeURIComponent('openid email') + '&nonce=' + encodeURIComponent(nonce);
      }
    });
  }
  function loadGis() {
    if (gisReady) { if (!adminToken && ownerKnown()) promptGoogle(); return; }
    if (gisLoading) return;
    var start = function () {
      gisLoading = false;
      if (!window.google || !window.google.accounts) { status('Google script could not load. Check your connection and refresh the panel.', false); return; }
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: handleAdminCredential,
        auto_select: true,
        cancel_on_tap_outside: false,
        itp_support: true,
        ux_mode: 'popup'
      });
      gisReady = true;
      if (adminToken) return;
      if (idToken) {
        exchangeCredential(idToken).then(function (ok) {
          if (ok) { status('', true); if (pendingSave) { pendingSave = false; saveContent(); } }
          else if (ownerKnown()) promptGoogle();
        });
      } else if (ownerKnown()) promptGoogle();
    };
    if (window.google && window.google.accounts) { start(); return; }
    gisLoading = true;
    var s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = start;
    s.onerror = function () { gisLoading = false; status('Google script could not load. Check your connection and refresh the panel.', false); };
    document.head.appendChild(s);
  }
  function itemEditor(list, i, withMeta, showMark, secKey) {
    var it = list[i];
    var d = el('<div class="adm-item">' +
      '<div style="display:flex;gap:8px;align-items:center"><b style="flex:1;font-size:15px">' + esc(it.name || '(new)') + '</b>' +
      '<button data-a="up" style="padding:6px 10px;border-radius:8px;border:1px solid #d7e0ec;background:#fff">↑</button>' +
      '<button data-a="down" style="padding:6px 10px;border-radius:8px;border:1px solid #d7e0ec;background:#fff">↓</button>' +
      (showMark ? '<label style="display:flex;gap:5px;align-items:center;font-size:12.5px;font-weight:800;color:#16233f;margin:0"><input type="checkbox" data-mark ' + (it._marked ? 'checked' : '') + '> Mark</label>' : '') +
      '<button data-a="del" style="padding:6px 10px;border-radius:8px;border:1px solid #f0c9c9;background:#fff;color:#b3261e;font-weight:700">Delete</button></div>' +
      '<label>Name</label><input type="text" data-f="name" value="' + esc(it.name) + '">' +
      '<label>Link (https://…)</label><input type="url" data-f="url" value="' + esc(it.url) + '">' +
      '<label>Logo URL (empty = automatic from the project site)</label><input type="url" data-f="logo" value="' + esc(it.logo) + '" placeholder="Automatic — or paste https://…/logo.png">' +
      '<div data-logo-preview style="display:none;align-items:center;gap:10px;margin-top:8px;padding:9px 11px;border:1px solid #dbeafe;border-radius:12px;background:#eff6ff"><img alt="" style="width:34px;height:34px;object-fit:contain"><span style="font-size:13px;color:#1d4ed8"><b>Logo found automatically</b><br><span style="color:#5b6b82">You can replace it manually above.</span></span></div>' +
      (withMeta ? '<label>Description</label><input type="text" data-f="meta" value="' + esc(it.meta) + '">' : '') +
      '<label style="display:flex;gap:8px;align-items:center;font-size:13px;color:#16233f"><input type="checkbox" data-f="visible" ' + (it.visible !== false ? 'checked' : '') + '> Show on site</label></div>');
    d.querySelectorAll('[data-f]').forEach(function (inp) {
      inp.oninput = inp.onchange = function () {
        it[inp.dataset.f] = inp.type === 'checkbox' ? inp.checked : inp.value;
        if (inp.dataset.f === 'name') it.id = slug(inp.value);
        if (inp.dataset.f === 'logo') { it._autoLogo = ''; refreshLogoPreview(); }
        if (inp.dataset.f === 'url') { it._touched = true; scheduleAutoLogo(); }
      };
    });
    var logoInput = d.querySelector('[data-f="logo"]');
    var preview = d.querySelector('[data-logo-preview]');
    function refreshLogoPreview() {
      if (!preview) return;
      var src = it.logo || '';
      preview.style.display = src ? 'flex' : 'none';
      if (src) preview.querySelector('img').src = src;
    }
    var autoTimer = null;
    function scheduleAutoLogo() {
      clearTimeout(autoTimer);
      autoTimer = setTimeout(function () {
        if (!/^https:\/\//.test(String(it.url || ''))) return;
        if (origLogo[secKey + ':' + it.id] || origLogo[secKey + ':' + slug(it.name)]) return; /* keep the original embedded logo */
        if (it.logo && it.logo !== it._autoLogo) return; /* manual logo: never overwrite */
        findAutoLogo(it.url).then(function (found) {
          if (!found || (it.logo && it.logo !== it._autoLogo)) return;
          it.logo = found; it._autoLogo = found;
          if (logoInput) logoInput.value = found;
          refreshLogoPreview();
        });
      }, 700);
    }
    refreshLogoPreview();
    if (!it.logo && it.url && it._touched) scheduleAutoLogo();
    var markBox = d.querySelector('[data-mark]');
    if (markBox) markBox.onchange = function () {
      it._marked = markBox.checked;
      var n = list.filter(function (x) { return x._marked; }).length;
      var db = document.getElementById('admDeleteMarked'), mb = document.getElementById('admMarkAll');
      if (db) { db.textContent = 'Delete marked (' + n + ')'; db.style.background = n ? '#b3261e' : '#cbd5e1'; }
      if (mb) mb.textContent = (list.length && n === list.length) ? 'Unmark all' : 'Mark all';
    };
    d.querySelectorAll('[data-a]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.a === 'del') list.splice(i, 1);
        if (b.dataset.a === 'up' && i > 0) { var t = list[i - 1]; list[i - 1] = list[i]; list[i] = t; }
        if (b.dataset.a === 'down' && i < list.length - 1) { var t2 = list[i + 1]; list[i + 1] = list[i]; list[i] = t2; }
        renderEditor();
      };
    });
    return d;
  }
  function renderEditor() {
    var body = document.getElementById('admBody');
    if (!body || !draft) return;
    if ((activeTab === 'links' || activeTab === 'addAdmin' || activeTab === 'menuColumns' || activeTab === 'theme' || activeTab === 'pageTitle') && !isOwnerAdmin()) activeTab = 'december';
    var tabs = [{ key: 'admins', label: 'Active admins' }]
      .concat(SECTIONS.map(function (s) { return { key: s.key, label: s.label }; }))
      .concat([{ key: 'support', label: 'Support contact' }])
      .concat(isOwnerAdmin() ? [{ key: 'links', label: 'Community links' }, { key: 'addAdmin', label: 'Add admin' }] : [])
      .concat([{ key: 'bannerVideo', label: 'Banner video' }, { key: 'announcement', label: 'Announcement' }])
      .concat(isOwnerAdmin() ? [{ key: 'theme', label: 'Edit theme' }, { key: 'pageTitle', label: 'Edit page title' }, { key: 'menuColumns', label: 'Menu columns' }] : []);
    var _sb=document.getElementById('admSaveBar');if(_sb)_sb.style.display=(activeTab==='admins'||activeTab==='addAdmin')?'none':'';
    body.innerHTML = '<div style="display:flex;gap:8px;overflow:auto;padding:4px 0 12px">' + tabs.map(function (t) {
      return '<button class="adm-tab' + (t.key === activeTab ? ' on' : '') + '" data-tab="' + t.key + '">' + esc(t.label) + '</button>';
    }).join('') + '</div><div id="admList"></div>';
    body.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { activeTab = b.dataset.tab; renderEditor(); }; });
    var list = body.querySelector('#admList');
    if (activeTab === 'links') {
      var fields = [['telegramChannel', 'Telegram channel'], ['telegramGroup', 'Telegram group'], ['x', 'X (Twitter)'], ['discord', 'Discord'], ['github', 'GitHub']];
      fields.forEach(function (f) {
        var d = el('<div class="adm-item"><label style="margin-top:0">' + f[1] + '</label><input type="url" value="' + esc(draft.links[f[0]] || '') + '" placeholder="https://…"></div>');
        d.querySelector('input').oninput = function (e) { draft.links[f[0]] = e.target.value; };
        list.appendChild(d);
      });
      return;
    }
    if (activeTab === 'admins' || activeTab === 'addAdmin') {
      if (!Array.isArray(draft.admins) || !draft.admins.length) draft.admins = [OWNER];
      var wrap = el(activeTab === 'admins'
        ? '<div class="adm-item"><h3 style="margin:0 0 4px">Active admins</h3><div id="admAdminList"></div><p style="color:#5b6b82;font-size:13px">Admins: ' + draft.admins.length + ' / 5.</p></div>'
        : '<div class="adm-item"><h3 style="margin:0 0 6px">Add admin</h3><p style="color:#5b6b82;font-size:13.5px;line-height:1.5;margin:0">Owner can add up to 5 admins. New admin signs in with their Gmail and is approved automatically.</p><div style="display:flex;gap:8px;margin-top:14px"><input type="text" id="admNewEmail" placeholder="Admin Gmail" style="flex:1"><button id="admAddBtn" style="border:0;border-radius:10px;padding:10px 16px;background:#16233f;color:#fff;font-weight:800">Add</button></div><div id="admAdminList" style="display:none"></div></div>');
      var renderAdmins = function () {
        wrap.querySelector('#admAdminList').innerHTML = draft.admins.map(function (e, i) {
          return '<div style="display:flex;align-items:center;gap:10px;border:1px solid #e2eaf4;border-radius:12px;padding:10px;margin-top:10px"><div style="flex:1;min-width:0"><b>' + esc(e) + '</b><div style="color:#5b6b82;font-size:12.5px">' + (e === OWNER ? 'Owner' : 'Admin ' + (i + 1)) + '</div></div>' +
            (e === OWNER ? '<span style="background:#e7f6ee;color:#137547;border-radius:999px;padding:5px 10px;font-size:12px;font-weight:800">Owner</span>' : !isOwnerAdmin() ? '<span style="background:#e7f6ee;color:#137547;border-radius:999px;padding:5px 10px;font-size:12px;font-weight:800">Active</span>' : '<button data-del-admin="' + i + '" style="background:#fff;color:#b42318;border:1px solid #f0c9c5;border-radius:10px;padding:8px 11px;font-weight:700">Remove</button>') + '</div>';
        }).join('');
        wrap.querySelectorAll('[data-del-admin]').forEach(function (b) { b.onclick = function () { draft.admins.splice(Number(b.dataset.delAdmin), 1); renderEditor(); status('Admin removed. Saving...', true); saveContent(); }; });
      };
      renderAdmins();
      if(wrap.querySelector('#admAddBtn'))wrap.querySelector('#admAddBtn').onclick = function () {
        var v = wrap.querySelector('#admNewEmail').value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { status('Enter a valid Gmail address.', false); return; }
        if (draft.admins.includes(v)) { status('That admin is already added.', false); return; }
        if (draft.admins.length >= 5) { status('Maximum 5 admins.', false); return; }
        draft.admins.push(v); renderEditor(); status('Admin added. Saving...', true); saveContent();
      };
      list.appendChild(wrap);
      return;
    }
    if (activeTab === 'bannerVideo') {
      var bv = el('<div class="adm-item"><h3 style="margin:0 0 6px">Banner video</h3><p style="color:#5b6b82;font-size:13.5px;line-height:1.5;margin:0">Admin can change the opening banner video on the home page. Upload a video, preview it, then Save changes.</p>' +
        '<video id="admBannerPreview" src="opening.mp4" controls muted loop playsinline style="width:100%;border-radius:14px;background:#111;margin-top:14px"></video>' +
        '<label style="display:block;margin-top:12px"><span style="display:block;text-align:center;border-radius:14px;padding:14px;background:#16233f;color:#fff;font-weight:800;cursor:pointer">Upload video</span><input type="file" id="admBannerFile" accept="video/mp4,video/webm" style="display:none"></label>' +
        '<p style="color:#5b6b82;font-size:13px">MP4 / WebM, maximum 3 minutes / 25 MB.</p><p id="admBannerName" style="font-size:13px;color:#43536e"></p></div>');
      var chosen = null;
      bv.querySelector('#admBannerFile').onchange = function (e) {
        chosen = e.target.files[0] || null;
        if (!chosen) return;
        if (chosen.size > 25 * 1024 * 1024) { status('Video is larger than 25 MB.', false); chosen = null; return; }
        var preview = bv.querySelector('#admBannerPreview');
        preview.src = URL.createObjectURL(chosen);
        preview.onloadedmetadata = function () {
          if (preview.duration > 180) { status('Video is longer than 3 minutes.', false); chosen = null; preview.src = 'opening.mp4'; bv.querySelector('#admBannerName').textContent = ''; }
        };
        bv.querySelector('#admBannerName').textContent = chosen.name;
        status('Video ready. Press Save changes to publish it.', true);
      };
      list.appendChild(bv);
      var saveBtn = document.getElementById('admSave');
      if (saveBtn) saveBtn.onclick = function () {
        if (!chosen) { status('Choose a video first.', false); return; }
        status('Uploading banner video...', true);
        var reader = new FileReader();
        reader.onload = function () {
          var data = String(reader.result).split(',')[1] || '';
          fetch('/api/banner-video', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ adminToken: adminToken, type: chosen.type, dataBase64: data }) })
            .then(function (r) { return r.json(); })
            .then(function (j) { status(j.ok ? 'Banner video saved. It will appear on the home page after deploy.' : 'Upload failed (' + (j.reason || 'error') + ').', !!j.ok); })
            .catch(function () { status('Upload failed: connection problem.', false); });
        };
        reader.readAsDataURL(chosen);
      };
      return;
    }
    if (activeTab === 'theme') {
      if (!draft.theme) draft.theme = 'light'; if (draft.autoTheme === undefined) draft.autoTheme = true;
      var themes = [['light','Light','linear-gradient(135deg,#fff,#dbeafe)'],['dark','Dark','linear-gradient(135deg,#111827,#334155)'],['navy','Navy','linear-gradient(135deg,#16233f,#2563eb)'],['mono','Black & white','linear-gradient(135deg,#000,#737373)'],['ocean','Ocean','linear-gradient(135deg,#082f49,#06b6d4)'],['emerald','Emerald','linear-gradient(135deg,#052e22,#10b981)'],['purple','Purple','linear-gradient(135deg,#2e1065,#8b5cf6)'],['sunset','Sunset','linear-gradient(135deg,#431407,#f97316)'],['rose','Rose','linear-gradient(135deg,#4c0519,#f43f5e)'],['gold','Gold','linear-gradient(135deg,#451a03,#f59e0b)'],['cyber','Cyber','linear-gradient(135deg,#020617,#22d3ee)'],['forest','Forest','linear-gradient(135deg,#052e16,#65a30d)'],['midnight-gold','Midnight Gold','linear-gradient(135deg,#050505,#d4af37)'],['royal-sapphire','Royal Sapphire','linear-gradient(135deg,#071633,#3b82f6)'],['emerald-luxe','Emerald Luxe','linear-gradient(135deg,#022c22,#34d399)'],['amethyst','Amethyst','linear-gradient(135deg,#1e1033,#a78bfa)'],['rose-gold','Rose Gold','linear-gradient(135deg,#2b1116,#fda4af)'],['platinum','Platinum','linear-gradient(135deg,#111827,#e5e7eb)'],['ocean-glass','Ocean Glass','linear-gradient(135deg,#042f3e,#22d3ee)'],['sunset-premium','Sunset Premium','linear-gradient(135deg,#2a1207,#fb923c)'],['cyber-neon','Cyber Neon','linear-gradient(135deg,#020617,#22d3ee)'],['forest-royal','Forest Royal','linear-gradient(135deg,#071f12,#84cc16)'],['ruby','Ruby','linear-gradient(135deg,#2a0710,#fb7185)'],['pearl','Pearl','linear-gradient(135deg,#f8fafc,#cbd5e1)']];
      var tw = el('<div class="adm-item"><h3 style="margin:0 0 6px">Edit theme</h3><p style="color:#5b6b82;font-size:13.5px;line-height:1.5;margin:0">Choose the home page theme. It appears on the main site page for all visitors.</p><button type="button" id="admAutoTheme" style="width:100%;display:flex;justify-content:space-between;align-items:center;border:1px solid #e2e8f2;border-radius:16px;padding:15px;background:#fff;font-weight:900;margin-top:14px;cursor:pointer"><span>Auto change daily</span><span style="background:#16233f;color:#fff;border-radius:999px;padding:7px 12px;font-size:12px">' + (draft.autoTheme ? 'ON' : 'OFF') + '</span></button><p style="color:#5b6b82;font-size:13px">Premium themes rotate automatically every day at 00:00 WIB.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">' +
        themes.map(function (t) { return '<button type="button" data-theme="' + t[0] + '" style="border:2px solid ' + (draft.theme === t[0] ? '#16233f' : '#e2e8f2') + ';border-radius:16px;padding:14px;background:#fff;font-weight:900;text-align:left;cursor:pointer"><span style="display:block;height:42px;border-radius:12px;background:' + t[2] + ';margin-bottom:9px"></span>' + t[1] + '</button>'; }).join('') + '</div></div>');
      tw.querySelector('#admAutoTheme').onclick = function () { draft.autoTheme = !draft.autoTheme; renderEditor(); status('Auto theme ' + (draft.autoTheme ? 'on' : 'off') + '. Press Save changes.', true); };
      tw.querySelectorAll('[data-theme]').forEach(function (b) { b.onclick = function () { draft.theme = b.dataset.theme; renderEditor(); status('Theme selected. Press Save changes to publish it.', true); }; });
      list.appendChild(tw);
      return;
    }
    if (activeTab === 'pageTitle') {
      if (!draft.pageTitle) draft.pageTitle = document.title;
      if (!draft.pageHeading) draft.pageHeading = 'Building the Future of Airdrop Hunting';
      var pw = el('<div class="adm-item"><h3 style="margin:0 0 6px">Edit page title</h3><p style="color:#5b6b82;font-size:13.5px;line-height:1.5;margin:0">Edit here, then press Save changes.</p>' +
        '<label>Browser tab title</label><input type="text" id="admPageTitle" value="' + esc(draft.pageTitle) + '">' +
        '<label>Main page heading</label><input type="text" id="admPageHeading" value="' + esc(draft.pageHeading) + '"></div>');
      pw.querySelector('#admPageTitle').oninput = function (e) { draft.pageTitle = e.target.value; };
      pw.querySelector('#admPageHeading').oninput = function (e) { draft.pageHeading = e.target.value; };
      list.appendChild(pw);
      return;
    }
    if (activeTab === 'announcement') {
      var a = draft.announcement;
      var d2 = el('<div class="adm-item"><label style="margin-top:0">Announcement text (banner at the top of the site)</label><input type="text" data-f="text" value="' + esc(a.text) + '">' +
        '<label>Link (optional)</label><input type="url" data-f="url" value="' + esc(a.url) + '">' +
        '<label style="display:flex;gap:8px;align-items:center;font-size:13px;color:#16233f"><input type="checkbox" data-f="visible" ' + (a.visible ? 'checked' : '') + '> Show banner</label></div>');
      d2.querySelectorAll('[data-f]').forEach(function (inp) {
        inp.oninput = inp.onchange = function () { a[inp.dataset.f] = inp.type === 'checkbox' ? inp.checked : inp.value; };
      });
      list.appendChild(d2);
      return;
    }
    if (!draft.menuColumns) draft.menuColumns = [];
    var arr = activeTab === 'support' ? draft.support : activeTab === 'menuColumns' ? draft.menuColumns : draft.sections[activeTab];
    var markable = ['december', 'bounty', 'endingSoon', 'faucets'].indexOf(activeTab) >= 0;
    if (markable) {
      var markedCount = arr.filter(function (x) { return x._marked; }).length;
      var allMarked = arr.length > 0 && markedCount === arr.length;
      var bar = el('<div style="display:flex;gap:8px;margin:0 0 10px"><button id="admMarkAll" style="flex:1;padding:12px;border-radius:12px;border:1px solid #d7e0ec;background:#fff;font-weight:800;color:#16233f">' + (allMarked ? 'Unmark all' : 'Mark all') + '</button>' +
        '<button id="admDeleteMarked" style="flex:1;padding:12px;border-radius:12px;border:0;background:' + (markedCount ? '#b3261e' : '#cbd5e1') + ';color:#fff;font-weight:800">Delete marked (' + markedCount + ')</button></div>');
      bar.querySelector('#admMarkAll').onclick = function () { arr.forEach(function (x) { x._marked = !allMarked; }); renderEditor(); };
      var delBtn = bar.querySelector('#admDeleteMarked'), armed = false;
      delBtn.onclick = function () {
        if (!markedCount) { status('Mark items first, then delete them together.', false); return; }
        if (!armed) { armed = true; delBtn.textContent = 'Tap again to delete ' + markedCount + ' item' + (markedCount > 1 ? 's' : ''); return; }
        for (var k = arr.length - 1; k >= 0; k--) if (arr[k]._marked) arr.splice(k, 1);
        renderEditor(); status(markedCount + ' item' + (markedCount > 1 ? 's' : '') + ' deleted from the draft. Press Save changes to publish.', true);
      };
      list.appendChild(bar);
    }
    var add = el('<button style="width:100%;padding:14px;margin:0 0 10px;border-radius:14px;border:1.5px dashed #b9c9dd;background:#fff;font-weight:800;color:#16233f">+ Add item</button>');
    add.onclick = function () { arr.unshift({ id: 'new-item-' + Date.now(), name: '', url: '', logo: '', meta: '', visible: true, _touched: true }); renderEditor(); status('New item added at the top. Fill in the name and an https:// link, then press Save changes.', true); var items = document.querySelectorAll('#admList .adm-item'); if (items.length) items[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    list.appendChild(add);
    arr.forEach(function (_, i) { list.appendChild(itemEditor(arr, i, activeTab === 'faucets', markable, activeTab)); });
    var save = document.getElementById('admSave');
    if (save) save.onclick = saveContent;
  }
  function saveContent() {
    var bad = null;
    ['december','bounty','endingSoon','onchain','faucets'].forEach(function (k) {
      ((draft.sections && draft.sections[k]) || []).forEach(function (it) {
        if (!bad && (!String(it.name || '').trim() || (it.url && !/^https:\/\//.test(it.url)) || (it.logo && !/^https:\/\//.test(it.logo)))) bad = it;
      });
    });
    if (bad) { status('An item is incomplete: fill in its name and use https:// links only, then save again.', false); return; }
    var needLogo = [];
    ['december','bounty','endingSoon','onchain','faucets'].forEach(function (k) {
      ((draft.sections && draft.sections[k]) || []).forEach(function (it) {
        if (it._touched && !it.logo && /^https:\/\//.test(String(it.url || '')) && !origLogo[k + ':' + it.id] && !origLogo[k + ':' + slug(it.name)]) needLogo.push(it);
      });
    });
    if (needLogo.length) {
      status('Finding logos automatically from the project sites...', true);
      Promise.all(needLogo.map(function (it) {
        return findAutoLogo(it.url).then(function (found) { if (found) { it.logo = found; it._autoLogo = found; } });
      })).then(function () { renderEditor(); proceedSave(); });
      return;
    }
    proceedSave();
  }
  function proceedSave() {
    try {
      adminToken = localStorage.getItem('chipset-admin-token') || adminToken;
      idToken = localStorage.getItem('chipset-admin-idtoken') || idToken;
    } catch (e) {}
    if (adminToken) { doSave(); return; }
    if (!ownerKnown()) { status('This panel is for the admin account only.', false); return; }
    pendingSave = true;
    status('Activating the admin session from the signed-in account...', true);
    if (idToken) {
      exchangeCredential(idToken).then(function (ok) {
        if (ok && pendingSave) { pendingSave = false; doSave(); }
        else if (!ok) promptGoogle();
      });
    } else promptGoogle();
  }
  function doSave() {
    status('Saving...', true);
    fetch('/api/content', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: idToken, adminToken: adminToken, content: draft }) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (r) {
        if (r.j && r.j.ok) { authRetried = false; currentContent = JSON.parse(JSON.stringify(draft)); applyContent(draft); status('Saved. Site content updated.', true); }
        else if (r.j && r.j.reason === 'not_configured') status('Storage is not active yet. Your changes have NOT been saved.', false);
        else if (r.j && r.j.reason === 'not_owner' && !authRetried) {
          authRetried = true; adminToken = null; idToken = null;
          try { localStorage.removeItem('chipset-admin-token'); localStorage.removeItem('chipset-admin-idtoken'); } catch (e) {}
          pendingSave = true; promptGoogle();
        }
        else if (r.j && r.j.reason === 'not_owner') status('The server did not accept the admin session. Your changes have not been saved.', false);
        else status('Save failed (' + ((r.j && r.j.reason) || r.s) + '). Your changes have not been saved.', false);
      }).catch(function () { status('Save failed: connection problem. Your changes have not been saved.', false); });
  }
  function checkHash() { if (location.hash === '#/admin') openAdmin(); }
  window.addEventListener('hashchange', checkHash);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checkHash); else checkHash();
})();
