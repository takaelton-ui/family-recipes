// The Feedback button in every family app. Loaded by apps.js. It shows only when someone is signed in.
// What is sent is collected in /family-recipes/feedback/.
(function () {
  'use strict';
  if (window.FamilyFeedback) return;
  const BASE = '/family-recipes/', KEEP = 'family-feedback-draft', esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const KINDS = { idea: 'Idea', wrong: 'Something is wrong', question: 'Question', praise: 'Praise', other: 'Other' }, NAMES = { recipes: 'Our Recipes', library: 'Our Library', labels: 'Our Labels', home: 'Home', people: 'Who sees which app' };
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
    if (c) sb = c; if (tab || !signedIn()) return;
    tab = document.createElement('family-feedback'); const r = tab.attachShadow({ mode: 'open' });
    r.innerHTML = '<style>:host{all:initial;position:fixed;right:0;top:46%;z-index:5}button{writing-mode:vertical-rl;min-width:24px;height:104px;padding:0 4px;border:1px solid #d8a04a;border-right:0;background:#14342B;color:#fff;font:600 13px/16px Figtree,system-ui,sans-serif;letter-spacing:.02em;cursor:pointer;border-radius:8px 0 0 8px}button:focus-visible{outline:3px solid #d8a04a;outline-offset:2px}@media(min-width:900px){button{min-width:34px;height:120px;font-size:15px}}@media print{:host{display:none!important}}</style><button>Feedback</button>';
    r.querySelector('button').onclick = form; document.body.append(tab);
  }
  function hide() { sb = null; if (tab) tab.remove(); tab = null; }

  // ---------- the form, in three steps ----------
  const CSS = `:host{all:initial;position:fixed;inset:0;z-index:2147483100}*{box-sizing:border-box}
.bg{position:absolute;inset:0;overflow:auto;background:rgba(10,14,12,.62);display:grid;align-items:start;justify-items:center;padding:calc(14px + env(safe-area-inset-top)) 12px calc(20px + env(safe-area-inset-bottom));font:400 17px/1.45 Figtree,system-ui,-apple-system,sans-serif;color:#171112}
.box{width:100%;max-width:620px;background:#fff;border-radius:16px;padding:16px;display:grid;gap:12px}
header{display:flex;align-items:center;justify-content:space-between}h2{margin:0;font:500 27px/1.15 "Bodoni Moda",Didot,"Bodoni 72",Georgia,serif}
.x{width:44px;height:44px;border:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer;margin:-6px -8px -6px 0}
.bar{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.bar i{height:4px;border-radius:2px;background:#ece7dc}.bar i.on{background:#c9973f}
section{border:1px solid #e5e2dc;border-radius:14px;padding:14px;display:grid;gap:12px}section.now{border-color:#14342B;box-shadow:0 0 0 2px rgba(20,52,43,.12)}section.later>*{opacity:.55}
.top{display:flex;gap:12px;align-items:flex-start;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left}.top>i{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font:600 15px Figtree,system-ui,sans-serif;background:#f1ede4;color:#5b5345}.now .top>i,.was .top>i{background:#14342B;color:#fff}.top b{display:block;font-weight:600;line-height:30px}.top small{display:block;font-size:15px;color:#5f5a57}.was .top{cursor:pointer}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips button{min-height:44px;padding:0 16px;border:1px solid #14342B;border-radius:22px;background:#fff;color:#14342B;font:600 16px Figtree,system-ui,sans-serif;cursor:pointer}.chips button[aria-pressed=true]{background:#14342B;color:#fff}
textarea{width:100%;min-height:130px;border:1px solid #8b8680;border-radius:8px;padding:12px;font:inherit;color:inherit;background:#fff;resize:vertical}
label.c{display:flex;gap:12px;align-items:center;min-height:44px}label.c input{width:24px;height:24px;margin:0;flex:none;accent-color:#14342B}
.go{display:flex;gap:10px;flex-wrap:wrap}.go button{min-height:48px;padding:0 20px;border-radius:10px;border:1px solid #14342B;background:#14342B;color:#fff;font:600 17px Figtree,system-ui,sans-serif;cursor:pointer}.go button.p{background:#fff;color:#171112;border-color:#bdb8b1}.go button:disabled{opacity:.5}
p{margin:0}.err{color:#a32a12}.sum{font-size:15px;color:#5f5a57;overflow-wrap:anywhere}:focus-visible{outline:3px solid #c9973f;outline-offset:2px}.bye{padding:14px 2px;display:grid;gap:14px}`;
  function form() {
    if (open_) return; open_ = true;
    const host = document.createElement('family-feedback-form'), r = host.attachShadow({ mode: 'open' }), was = document.activeElement, flow = document.documentElement.style.overflow, old = store();
    const a = { app: here(), page: page(), kind: KINDS[old.kind] ? old.kind : '', body: old.body || '', hide: false, step: 1, err: '', busy: false, sent: false }; if (a.kind && a.body) a.step = 2;
    const $ = s => r.querySelector(s), close = () => { host.remove(); open_ = false; document.documentElement.style.overflow = flow; removeEventListener('keydown', key, true); if (was && was.focus) was.focus(); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } if (e.key === 'Tab') { const f = [...r.querySelectorAll('button:not(:disabled),textarea,input,a')], at = f.indexOf(r.activeElement), to = e.shiftKey ? at - 1 : at + 1; if (f.length) { e.preventDefault(); f[(to + f.length) % f.length].focus(); } } };
    const step = (n, title, hint, inner) => { const now = a.step === n, done = a.step > n, tag = done ? 'button' : 'div'; return `<section class="${now ? 'now' : done ? 'was' : 'later'}"><${tag} class="top"${done ? ` data-to="${n}"` : ''}><i>${n}</i><span><b>Step ${n}: ${title}</b><small>${hint}</small></span></${tag}>${now ? inner : ''}</section>`; };
    const cancel = '<button class="p" data-x>Cancel</button>';
    function draw(focus) {
      r.innerHTML = `<style>${CSS}</style><div class="bg"><div class="box" role="dialog" aria-modal="true" aria-label="Send feedback"><header><h2>Send feedback</h2><button class="x" data-x aria-label="Close"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button></header>${a.sent ? '<div class="bye" role="status"><p><b>Thank you, your feedback is sent.</b></p><p>It is on the feedback list of the family apps now.</p><div class="go"><button data-x>Close</button></div></div>'
        : `<div class="bar" aria-hidden="true">${[1, 2, 3].map(n => `<i${a.step >= n ? ' class="on"' : ''}></i>`).join('')}</div>`
        + step(1, 'What is it about?', a.step > 1 ? esc(KINDS[a.kind]) : 'Tap the one that fits best.', `<div class="chips">${Object.entries(KINDS).map(([k, l]) => `<button data-kind="${k}" aria-pressed="${a.kind === k}">${l}</button>`).join('')}</div><div class="go">${cancel}</div>`)
        + step(2, 'Tell us more', a.step === 2 ? (a.kind === 'wrong' ? 'What did you do, and what happened?' : 'A few words are enough.') : a.step > 2 ? esc(a.body.length > 90 ? a.body.slice(0, 90) + '…' : a.body) : '', `<textarea maxlength="4000" aria-label="Your feedback">${esc(a.body)}</textarea><div class="go"><button data-next${a.body.trim() ? '' : ' disabled'}>Next</button>${cancel}</div>`)
        + step(3, 'Send', 'Tick the box if you do not want us to see your name.', `<label class="c"><input type="checkbox"${a.hide ? ' checked' : ''}><span>Do not show my name</span></label><p class="sum">About: ${esc(NAMES[a.app] || a.app)}${a.page ? ', ' + esc(a.page) : ''}</p>${a.err ? `<p class="err" role="alert">${esc(a.err)}</p>` : ''}<div class="go"><button data-send${a.busy ? ' disabled' : ''}>${a.busy ? 'Sending…' : 'Send'}</button>${cancel}</div>`)}</div></div>`;
      const f = focus && $(focus); if (f) f.focus();
    }
    async function send() {
      a.busy = true; a.err = ''; draw();
      try {
        const c = await client(), { data } = await c.auth.getSession(); if (!data || !data.session) throw new Error('signin');
        const { error } = await c.from('feedback').insert({ app: a.app, page: a.page, kind: a.kind, body: a.body.trim(), who: a.hide ? null : data.session.user.id }); if (error) throw error;
        store(null); a.sent = true;
      } catch (e) { console.warn(e); a.err = e.message === 'signin' ? 'Please sign in to the app again, then send it. Your text is kept.' : e.code === '42P01' || /PGRST205|schema cache|does not exist/.test((e.code || '') + e.message) ? 'The feedback list needs its update in Supabase first. Your text is kept.' : 'It was not sent. Check your internet and try again. Your text is kept.'; }
      a.busy = false; draw(a.sent ? '.go button' : '[data-send]');
    }
    r.addEventListener('click', e => {
      if (e.target.classList.contains('bg')) return a.body.trim() ? null : close(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if ('x' in d) return close(); if (d.kind) { a.kind = d.kind; a.step = 2; store({ kind: a.kind, body: a.body }); return draw('textarea'); } if (d.to) { a.step = +d.to; return draw(a.step === 2 ? 'textarea' : '.chips button'); } if ('next' in d) { a.step = 3; return draw('[data-send]'); } if ('send' in d) return send();
    });
    r.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') { a.body = e.target.value; $('[data-next]').disabled = !a.body.trim(); store({ kind: a.kind, body: a.body }); } else if (e.target.type === 'checkbox') a.hide = e.target.checked; });
    document.documentElement.style.overflow = 'hidden'; addEventListener('keydown', key, true); document.body.append(host); draw(a.step === 2 ? 'textarea' : '.chips button');
  }
  window.FamilyFeedback = { show, hide, open: form, KINDS, NAMES };
  if (document.body) show(); else addEventListener('DOMContentLoaded', () => show());
})();
