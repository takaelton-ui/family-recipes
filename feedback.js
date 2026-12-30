// The Feedback button in every family app. Loaded by apps.js. It shows only when someone is signed in.
// What is sent is collected in /family-recipes/feedback/.
(function () {
  'use strict';
  if (window.FamilyFeedback) return;
  const BASE = '/family-recipes/', KEEP = 'family-feedback-draft', esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const KINDS = { idea: 'Idea', wrong: 'Something is wrong', other: 'Other' }, ASK = { idea: ['What is your idea?', 'Say what you would like, and why it would help.', 'Your idea', 'Picture', 1], wrong: ['What went wrong?', 'Say what you tapped and what happened.', 'What happened', 'Screenshot', 0], other: ['What would you like to tell us?', 'Write it in your own words.', 'Your message', 'Picture', 1] }, NAMES = { recipes: 'Our Recipes', library: 'Our Library', labels: 'Our Labels', home: 'Home', people: 'Who sees which app' };
  const here = () => { const p = location.pathname; return /home-label-printer/.test(p) ? 'labels' : (p.match(/\/(library|home|people)\//) || [, 'recipes'])[1]; };
  const page = () => { const h = [...document.querySelectorAll('h1')].find(x => x.offsetParent); return ((h && (h.getAttribute('aria-label') || h.innerText)) || document.title || '').replace(/\s+/g, ' ').trim().slice(0, 200); };
  const store = v => { try { if (v === undefined) return JSON.parse(localStorage.getItem(KEEP)) || {}; if (v) localStorage.setItem(KEEP, JSON.stringify(v)); else localStorage.removeItem(KEEP); } catch { /* no storage */ } return {}; };
  const signedIn = () => { try { return Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k) && /access_token/.test(localStorage.getItem(k) || '')); } catch { return false; } };
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('offline')); document.head.append(s); });
  let sb = null, tab = null, open_ = false;
  async function client() {
    if (sb) return sb; if (!window.APP_CONFIG) await script(BASE + 'config.js'); if (!window.supabase) await script(BASE + 'vendor/supabase.js');
    return sb = window.supabase.createClient(window.APP_CONFIG.supabaseUrl, window.APP_CONFIG.supabaseKey);
  }

  // ---------- the button: a narrow tab in the margin on the right, so it never covers what you read ----------
  function show(c) {
    if (c) { sb = c; news(); } if (tab || !signedIn()) return;
    tab = document.createElement('family-feedback'); const r = tab.attachShadow({ mode: 'open' });
    r.innerHTML = '<style>:host{all:initial;position:fixed;right:0;top:46%;z-index:5}button{writing-mode:vertical-rl;min-width:24px;height:104px;padding:0 4px;border:1px solid #d8a04a;border-right:0;background:#14342B;color:#fff;font:600 13px/16px Figtree,system-ui,sans-serif;letter-spacing:.02em;cursor:pointer;border-radius:8px 0 0 8px}button:focus-visible{outline:3px solid #d8a04a;outline-offset:2px}@media(min-width:900px){button{min-width:34px;height:120px;font-size:15px}}@media print{:host{display:none!important}}</style><button>Feedback</button>';
    r.querySelector('button').onclick = form; document.body.append(tab);
  }
  function hide() { sb = null; asked = 0; document.querySelector('family-feedback-news')?.remove(); if (tab) tab.remove(); tab = null; }

  // ---------- an answer to what you sent: shown once on every phone, the next time you open an app ----------
  const SEEN = 'family-feedback-seen', mark = f => f.id + ':' + f.status + ':' + f.answer;
  const seen = v => { try { if (v) localStorage.setItem(SEEN, JSON.stringify(v.slice(-200))); else return JSON.parse(localStorage.getItem(SEEN)) || []; } catch { /* no storage */ } return []; };
  let asked = 0;
  async function news() {
    if (Date.now() - asked < 6e5 || document.querySelector('family-feedback-news') || /\/feedback\//.test(location.pathname)) return; asked = Date.now();
    try {
      const { data } = await sb.auth.getSession(); if (!data?.session) return;
      const r = await sb.from('feedback').select('id,kind,body,answer,status').eq('who', data.session.user.id).order('created_at', { ascending: false }).limit(50); if (r.error) return;
      const old = seen(), xs = r.data.filter(f => (f.answer || f.status === 'done') && !old.includes(mark(f))); if (!xs.length) return;
      const host = document.createElement('family-feedback-news'), s = host.attachShadow({ mode: 'open' }), short = t => t.length > 110 ? t.slice(0, 110) + '…' : t;
      s.innerHTML = `<style>:host{all:initial;position:fixed;z-index:2147482000;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top))}*{box-sizing:border-box}.c{max-width:560px;max-height:70vh;overflow:auto;margin:auto;background:#fff;color:#171112;border:1px solid #c9973f;border-radius:16px;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.28);font:400 17px/1.45 Figtree,system-ui,-apple-system,sans-serif;display:grid;gap:12px}h2{margin:0;font:500 24px/1.15 "Bodoni Moda",Didot,"Bodoni 72",Georgia,serif}p{margin:0;overflow-wrap:anywhere}.q{color:#5f5a57;font-size:15px}.a{white-space:pre-wrap}.i{display:grid;gap:4px}.i+.i{border-top:1px solid #e5e2dc;padding-top:12px}.g{display:flex;gap:10px}button,a{min-height:48px;padding:0 20px;border-radius:10px;border:1px solid #14342B;background:#14342B;color:#fff;font:600 17px Figtree,system-ui,sans-serif;cursor:pointer;display:grid;place-items:center;text-decoration:none}a{background:#fff;color:#171112;border-color:#bdb8b1}:focus-visible{outline:3px solid #c9973f;outline-offset:2px}@media print{:host{display:none!important}}</style><div class="c" role="status"><h2>${xs.length === 1 ? 'Answer to your feedback' : 'Answers to your feedback'}</h2>${xs.slice(0, 5).map(f => `<div class="i"><p class="q">You wrote: ${esc(short(f.body))}</p>${f.answer ? `<p class="a">${esc(f.answer)}</p>` : ''}${f.status === 'done' ? '<p><b>This is done.</b></p>' : ''}</div>`).join('')}<div class="g"><button>OK</button><a href="${BASE}feedback/">See my feedback</a></div></div>`;
      s.addEventListener('click', e => { if (e.target.closest('button,a')) { seen([...seen(), ...xs.map(mark)]); host.remove(); } }); document.body.append(host);
    } catch (e) { console.warn('No answers fetched', e); }
  }

  // ---------- the form, in three steps ----------
  const CSS = `:host{all:initial;position:fixed;inset:0;z-index:2147483100}*{box-sizing:border-box}
.bg{position:absolute;inset:0;overflow:auto;background:rgba(10,14,12,.62);display:grid;align-items:start;justify-items:center;padding:calc(14px + env(safe-area-inset-top)) 12px calc(20px + env(safe-area-inset-bottom));font:400 17px/1.45 Figtree,system-ui,-apple-system,sans-serif;color:#171112}
.box{width:100%;max-width:620px;background:#fff;border-radius:16px;padding:16px;display:grid;gap:12px}
header{display:flex;align-items:center;justify-content:space-between}h2{margin:0;font:500 27px/1.15 "Bodoni Moda",Didot,"Bodoni 72",Georgia,serif}
.x{width:44px;height:44px;border:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer;margin:-6px -8px -6px 0}
.bar{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.bar i{height:4px;border-radius:2px;background:#ece7dc}.bar i.on{background:#c9973f}
section{border:1px solid #e5e2dc;border-radius:14px;padding:14px;display:grid;gap:12px}section.now{border-color:#14342B;box-shadow:0 0 0 2px rgba(20,52,43,.12)}section.later>*{opacity:.55}
.top{display:flex;gap:12px;align-items:flex-start;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left}.top>i{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font:600 15px Figtree,system-ui,sans-serif;background:#f1ede4;color:#5b5345}.now .top>i,.was .top>i{background:#14342B;color:#fff}.top b{display:block;font-weight:600;line-height:30px}.top small{display:block;font-size:15px;color:#5f5a57}.was .top>i{background:#f1ede4;color:#14342B;border:1px solid #c9973f}.said{display:block;padding-top:8px;overflow-wrap:anywhere}.ch{border:0;background:none;color:inherit;font:600 16px Figtree,system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;min-height:44px;margin:-10px 0;padding:0 8px;cursor:pointer}.f{display:grid;gap:6px;font-weight:600;font-size:15px;color:#4d4845}.f textarea,.f input[type=url]{font:400 17px/1.45 Figtree,system-ui,sans-serif;color:#171112}.f input[type=url]{width:100%;min-height:50px;border:1px solid #8b8680;border-radius:8px;padding:0 12px;background:#fff}.add{display:flex;gap:10px;align-items:center;min-height:52px;padding:0 14px;border:1.5px dashed #a87a2c;border-radius:10px;background:#f7f2e9;color:#171112;font-size:17px;cursor:pointer;position:relative}.add input{position:absolute;inset:0;width:100%;opacity:0;cursor:pointer}.add:focus-within{outline:3px solid #c9973f;outline-offset:2px}.pic{display:flex;align-items:center;gap:12px}.pic img{width:96px;height:96px;object-fit:cover;border-radius:8px;border:1px solid #e5e2dc}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips button{min-height:44px;padding:0 16px;border:1px solid #14342B;border-radius:22px;background:#fff;color:#14342B;font:600 16px Figtree,system-ui,sans-serif;cursor:pointer}.chips button[aria-pressed=true]{background:#14342B;color:#fff}
textarea{width:100%;min-height:130px;border:1px solid #8b8680;border-radius:8px;padding:12px;font:inherit;color:inherit;background:#fff;resize:vertical}
label.c{display:flex;gap:12px;align-items:center;min-height:44px}label.c input{width:24px;height:24px;margin:0;flex:none;accent-color:#14342B}
.go{display:flex;gap:10px}.go .w{flex:1}.go button{min-height:48px;padding:0 20px;border-radius:10px;border:1px solid #14342B;background:#14342B;color:#fff;font:600 17px Figtree,system-ui,sans-serif;cursor:pointer}.go button.p{background:#fff;color:#171112;border-color:#bdb8b1}.go button:disabled{opacity:.5}
p{margin:0}.err{color:#a32a12}.sum{font-size:15px;color:#5f5a57;overflow-wrap:anywhere}:focus-visible{outline:3px solid #c9973f;outline-offset:2px}.bye{padding:14px 2px;display:grid;gap:14px}`;
  async function small(file) { // makes the picture small enough to send
    const url = URL.createObjectURL(file);
    try {
      const i = await new Promise((ok, no) => { const x = new Image(); x.onload = () => ok(x); x.onerror = no; x.src = url; }), k = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('picture')), 'image/jpeg', 0.85));
    } finally { URL.revokeObjectURL(url); }
  }
  function form() {
    if (open_) return; open_ = true;
    const host = document.createElement('family-feedback-form'), r = host.attachShadow({ mode: 'open' }), was = document.activeElement, flow = document.documentElement.style.overflow, old = store();
    const a = { app: here(), page: page().toLowerCase() === (NAMES[here()] || '').toLowerCase() ? '' : page(), kind: KINDS[old.kind] ? old.kind : '', body: old.body || '', link: old.link || '', file: null, url: '', path: '', hide: false, step: 1, err: '', busy: false, sent: false }; if (a.kind && a.body) a.step = 2;
    const $ = s => r.querySelector(s), close = () => { host.remove(); open_ = false; if (a.url) URL.revokeObjectURL(a.url); document.documentElement.style.overflow = flow; removeEventListener('keydown', key, true); if (was && was.focus) was.focus(); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } if (e.key === 'Tab') { const f = [...r.querySelectorAll('button:not(:disabled),textarea,input,a')], at = f.indexOf(r.activeElement), to = e.shiftKey ? at - 1 : at + 1; if (f.length) { e.preventDefault(); f[(to + f.length) % f.length].focus(); } } };
    const step = (n, title, hint, inner, said) => { const now = a.step === n, done = a.step > n; return `<section class="${now ? 'now' : done ? 'was' : 'later'}"><div class="top"><i>${done ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-label="Done"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>' : n}</i><span><b>Step ${n}: ${title}</b><small>${hint}</small>${done ? `<span class="said">${said} <button class="ch" data-to="${n}" aria-label="Change step ${n}">Change</button></span>` : ''}</span></div>${now ? inner : ''}</section>`; };
    const q = () => ASK[a.kind] || ['Tell us more', '', 'Your message', 'Picture', 1], back = '<button class="p" data-back>Back</button>', keep = () => store({ kind: a.kind, body: a.body, link: a.link });
    const cancel = '<button class="p" data-x>Cancel</button>';
    function draw(focus) {
      r.innerHTML = `<style>${CSS}</style><div class="bg"><div class="box" role="dialog" aria-modal="true" aria-label="Send feedback"><header><h2>Send feedback</h2><button class="x" data-x aria-label="Close"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button></header>${a.sent ? `<div class="bye" role="status"><p><b>Thank you, your feedback is sent.</b></p><p>${a.hide ? 'It is on the feedback list of the family apps now.' : 'You see the answer here in the app.'}</p><div class="go"><button class="p" data-x>Close</button><button class="w" data-list>See the list</button></div></div>`
        : `<div class="bar" aria-hidden="true">${[1, 2, 3].map(n => `<i${a.step >= n ? ' class="on"' : ''}></i>`).join('')}</div>`
        + step(1, 'What is it about?', 'Tap the one that fits best.', `<div class="chips">${Object.entries(KINDS).map(([k, l]) => `<button data-kind="${k}" aria-pressed="${a.kind === k}">${l}</button>`).join('')}</div><div class="go">${cancel}</div>`, esc(KINDS[a.kind]))
        + step(2, a.step === 1 ? 'Tell us more' : q()[0], a.step === 1 ? '' : q()[1], `<label class="f">${q()[2]}<textarea maxlength="4000">${esc(a.body)}</textarea></label><div class="f"><span>${q()[3]} (optional)</span>${a.url ? `<div class="pic"><img src="${a.url}" alt="${q()[3]}"><button class="ch" data-nopic>Remove</button></div>` : `<label class="add"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3.500l1.500-2.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.300"/></svg>Add a ${q()[3].toLowerCase()}<input type="file" accept="image/*"></label>`}</div>${q()[4] ? `<label class="f">Link (optional)<input type="url" inputmode="url" autocapitalize="off" autocorrect="off" maxlength="1000" placeholder="https://" value="${esc(a.link)}"></label>` : ''}${a.err ? `<p class="err" role="alert">${esc(a.err)}</p>` : ''}<div class="go">${cancel}${back}<button class="w" data-next${a.body.trim() ? '' : ' disabled'}>Next</button></div>`, esc(a.body.length > 90 ? a.body.slice(0, 90) + '…' : a.body) + (a.url ? ', with a picture' : ''))
        + step(3, 'Send', 'Tick the box if you do not want us to see your name.', `<label class="c"><input type="checkbox"${a.hide ? ' checked' : ''}><span>Do not show my name. You then get no answer either.</span></label><p class="sum">About: ${esc(NAMES[a.app] || a.app)}${a.page ? ', ' + esc(a.page) : ''}</p>${a.err ? `<p class="err" role="alert">${esc(a.err)}</p>` : ''}<div class="go">${cancel}${back}<button class="w" data-send${a.busy ? ' disabled' : ''}>${a.busy ? 'Sending…' : 'Send'}</button></div>`)}</div></div>`;
      const f = focus && $(focus); if (f) f.focus();
    }
    async function send() {
      a.busy = true; a.err = ''; draw();
      try {
        const c = await client(), { data } = await c.auth.getSession(); if (!data || !data.session) throw new Error('signin');
        if (a.file && !a.path) { const p = crypto.randomUUID() + '.jpg', u = await c.storage.from('feedback').upload(p, a.file, { contentType: 'image/jpeg' }); if (u.error) throw u.error; a.path = p; }
        const { error } = await c.from('feedback').insert({ app: a.app, page: a.page, kind: a.kind, body: a.body.trim(), who: a.hide ? null : data.session.user.id, photo: a.path, link: ASK[a.kind][4] ? a.link : '' }); if (error) throw error;
        store(null); a.sent = true;
      } catch (e) { console.warn(e); a.err = e.message === 'signin' ? 'Please sign in to the app again, then send it. Your text is kept.' : e.code === '42P01' || /PGRST20[45]|schema cache|does not exist|bucket not found/i.test((e.code || '') + e.message) ? 'The feedback list needs its update in Supabase first. Your text is kept.' : 'It was not sent. Check your internet and try again. Your text is kept.'; }
      a.busy = false; draw(a.sent ? '.go button' : '[data-send]');
    }
    r.addEventListener('click', e => {
      if (e.target.classList.contains('bg')) return a.body.trim() ? null : close(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if ('x' in d) return close(); if ('list' in d) { location.href = BASE + 'feedback/'; return; } if (d.kind) { a.kind = d.kind; a.step = 2; keep(); return draw('textarea'); } if ('back' in d) { a.step--; a.err = ''; return draw(a.step === 2 ? 'textarea' : '.chips button'); } if ('nopic' in d) { URL.revokeObjectURL(a.url); a.url = a.path = ''; a.file = null; return draw('textarea'); } if (d.to) { a.step = +d.to; return draw(a.step === 2 ? 'textarea' : '.chips button'); } if ('next' in d) { a.err = ''; a.link = a.link.trim(); if (a.link && ASK[a.kind][4]) { if (!/^https?:\/\//i.test(a.link)) a.link = 'https://' + a.link; if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(a.link)) { a.err = 'This link does not look right. Correct it or leave it empty.'; return draw('input[type=url]'); } } keep(); a.step = 3; return draw('[data-send]'); } if ('send' in d) return send();
    });
    r.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') { a.body = e.target.value; $('[data-next]').disabled = !a.body.trim(); keep(); } else if (e.target.type === 'url') { a.link = e.target.value; keep(); } else if (e.target.type === 'checkbox') a.hide = e.target.checked; });
    r.addEventListener('change', async e => {
      if (e.target.type !== 'file' || !e.target.files[0]) return; a.err = '';
      try { a.file = await small(e.target.files[0]); a.url = URL.createObjectURL(a.file); a.path = ''; } catch { a.err = 'This picture could not be read. Try another one.'; } draw(a.url ? '[data-next]' : 'textarea');
    });
    document.documentElement.style.overflow = 'hidden'; addEventListener('keydown', key, true); document.body.append(host); draw(a.step === 2 ? 'textarea' : '.chips button');
  }
  window.FamilyFeedback = { show, hide, open: form, KINDS, NAMES };
  if (document.body) show(); else addEventListener('DOMContentLoaded', () => show());
})();
