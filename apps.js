// "Our apps": the one list of family apps, used by every app. Add a line to LIST and it shows up everywhere.
// Once supabase/010_family_access.sql has run, the list comes from the database, per person.
// Use: <script src="/family-recipes/apps.js"></script> and FamilyApps.open('recipes') on a button.
(function () {
  'use strict';
  const LIST = [
    ['recipes', 'Our Recipes', 'Recipes, meals for the week, groceries', '/family-recipes/', '#14342B', '#fff'],
    ['library', 'Our Library', 'Books and games at home, and who has them', '/family-recipes/library/', '#6B1428', '#fff'],
    ['labels', 'Our Labels', 'Labels for jars, cables and shelves', '/home-label-printer/', '#3D461E', '#fff']
  ];
  const OFF = ['home']; // Imba Home stays out of the menus for now
  const KEY = 'family-apps-menu', safe = u => /^(\/[^\/]|https:\/\/)/.test(u) && !/["'<> ]/.test(u), esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  let todo = 0; // open feedback, for the one who decides
  let menu = null; try { menu = JSON.parse(localStorage.getItem(KEY)); } catch { /* no storage: the standard list */ }
  const rows = () => Array.isArray(menu?.apps) ? menu.apps.filter(a => safe(a.url) && !OFF.includes(a.id)).map(a => [a.id, esc(String(a.name).replace('Home label printer', 'Our Labels')), esc(a.about), a.url, hex(a.color, '#171112'), hex(a.ink, '#ffffff')]) : LIST;
  // Call after signing in. Fetches what this person may see and remembers it on this phone for the menu.
  async function sync(sb) {
    if (window.FamilyFeedback) window.FamilyFeedback.show(sb);
    try { const { data, error } = await sb.rpc('my_apps'); if (error) { if (/my_apps/.test(error.message)) forget(); return; } menu = data; localStorage.setItem(KEY, JSON.stringify(data)); if (data?.admin) { const f = await sb.from('feedback').select('id', { count: 'exact', head: true }).eq('status', 'open'); todo = f.error ? 0 : f.count || 0; } } catch { /* offline: keep the last list */ }
  }
  function forget() { menu = null; if (window.FamilyFeedback) window.FamilyFeedback.hide(); try { localStorage.removeItem(KEY); } catch { /* no storage */ } }
  // A link that opens the label printer with these labels ready to check: [{ a: name, b: extra line, place, qr }]
  const label = rows => '/home-label-printer/#labels=' + btoa(unescape(encodeURIComponent(JSON.stringify(rows)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const ICON = '<svg class="i" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>';
  const LOOK = '/family-recipes/look/', GOLD = ['recipes', 'library', 'labels', 'ledger', 'office', 'shower', 'bedroom', 'attic', 'shed', 'kitchen'];
  const gem = (id, name) => GOLD.includes(id) || id === 'front' ? `<img src="${LOOK}gold-${id === 'front' ? 'home' : id}.png?v=a80410" alt="" width="96" height="96">` : `<i aria-hidden="true">${[...name][0] === '&' ? '?' : [...name][0] || '?'}</i>`;
  const CSS = `:host{all:initial;position:fixed;inset:0;z-index:2147483000;color-scheme:dark}*{box-sizing:border-box}
.pg{position:absolute;inset:0;overflow:auto;background:radial-gradient(130% 70% at 100% 0%,#5e1226 0%,#1a060c 55%,#0b0b0d 100%);color:#fff;font:400 17px/1.45 Figtree,system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;padding:calc(16px + env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) calc(26px + env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));animation:drop .75s cubic-bezier(.76,0,.18,1)}
button{display:flex;align-items:center;gap:12px;align-self:flex-start;min-height:52px;padding:0 14px 0 4px;border:0;background:none;color:inherit;font:600 17px Figtree,system-ui,sans-serif;cursor:pointer}
main{flex:1;width:100%;max-width:600px;margin:auto;display:flex;flex-direction:column;justify-content:center;padding:14px 0}
a{display:flex;align-items:center;gap:20px;padding:7px 0;color:inherit;text-decoration:none;animation:item .8s calc(.2s + var(--n)*.07s) cubic-bezier(.16,.9,.2,1) both}
a img{width:92px;height:92px;flex:none;display:block;transition:transform .5s cubic-bezier(.2,.8,.2,1)}a:hover img{transform:rotate(-8deg) scale(1.1)}a i{width:68px;height:68px;margin:12px;flex:none;border:3px solid #d8a04a;border-radius:50%;display:grid;place-items:center;font:500 32px/1 "Bodoni Moda",Didot,serif;color:#f0bd62}
b{display:block;font:400 clamp(36px,11vw,50px)/1.02 "Bodoni Moda",Didot,"Bodoni 72",Georgia,serif;letter-spacing:-.02em}a span span{display:block;font-size:16px;color:#f0bd62;padding-top:3px}
a.who{align-self:flex-start;min-height:52px;font-weight:500;text-decoration:underline;text-underline-offset:5px;text-decoration-color:#f0bd62;margin-top:10px}
:focus-visible{outline:3px solid #f0bd62;outline-offset:2px}
@media(max-height:640px){a img{width:70px;height:70px}a i{width:52px;height:52px;margin:9px}main{justify-content:flex-start}}
@keyframes drop{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0)}}@keyframes item{from{transform:translateY(60px);opacity:0}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
  const SHORT = { recipes: 'Recipes', library: 'Library', labels: 'Labels', ledger: 'Ledger', office: 'Office', shower: 'Shower', bedroom: 'Main bedroom', attic: 'Attic', shed: 'Shed', kitchen: 'Kitchen' };
  function open(here) {
    if (document.querySelector('family-apps')) return;
    const host = document.createElement('family-apps'), was = document.activeElement, r = host.attachShadow({ mode: 'open' });
    const all = [['front', 'Home', '', '/family-recipes/home/'], ...rows()];
    r.innerHTML = `<style>${CSS}</style><div class="pg" role="dialog" aria-modal="true" aria-label="Our apps"><button aria-label="Back"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4.500M11 5.500 4.500 12l6.500 6.500"/></svg>Back</button><main>${all.map(([id, name, , url], n) => `<a href="${url}" style="--n:${n}" aria-label="${id === 'front' ? 'Family home' : name}"${id === here ? ' data-here aria-current="page"' : ''}${/^https/.test(url) ? ' target="_blank" rel="noopener"' : ''}>${gem(id, name)}<span><b>${SHORT[id] || name}</b>${id === here ? '<span>You are here</span>' : ''}</span></a>`).join('')}${all.length > 1 ? '' : '<p>No apps have been chosen for you yet.</p>'}${menu?.admin ? `<a class="who" style="--n:${all.length}" href="/family-recipes/people/">Who sees which app</a>` : ''}<a class="who" style="--n:${all.length + 1}" href="/family-recipes/feedback/">${menu?.admin ? 'Feedback list' + (todo ? ` (${todo} open)` : '') : 'My feedback'}</a></main></div>`;
    const flow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const close = () => { host.remove(); document.documentElement.style.overflow = flow; removeEventListener('keydown', key, true); if (was && was.focus) was.focus(); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } if (e.key === 'Tab') { const f = [...r.querySelectorAll('button,a')], at = f.indexOf(r.activeElement), to = e.shiftKey ? at - 1 : at + 1; e.preventDefault(); f[(to + f.length) % f.length].focus(); } };
    r.querySelector('button').onclick = close;
    r.querySelector('main').onclick = e => { const a = e.target.closest('a'); if (a && 'here' in a.dataset) { e.preventDefault(); close(); } };
    addEventListener('keydown', key, true); document.body.append(host); r.querySelector('button').focus();
  }
  addEventListener('pageshow', e => { if (e.persisted) { const x = document.querySelector('family-apps'); if (x) x.shadowRoot.querySelector('button').click(); } });
  window.FamilyApps = { list: LIST, icon: ICON, open, sync, forget, label, may: id => !Array.isArray(menu?.apps) || menu.apps.some(a => a.id === id) };
  { const s = document.createElement('script'); s.src = '/family-recipes/feedback.js?v=42add3ff'; s.async = true; document.head.append(s); } // the Feedback button in every app
})();
