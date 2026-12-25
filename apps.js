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
  const KEY = 'family-apps-menu', safe = u => /^(\/[^\/]|https:\/\/)/.test(u) && !/["'<> ]/.test(u), esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  let menu = null; try { menu = JSON.parse(localStorage.getItem(KEY)); } catch { /* no storage: the standard list */ }
  const rows = () => Array.isArray(menu?.apps) ? menu.apps.filter(a => safe(a.url)).map(a => [a.id, esc(String(a.name).replace('Home label printer', 'Our Labels')), esc(a.about), a.url, hex(a.color, '#171112'), hex(a.ink, '#ffffff')]) : LIST;
  // Call after signing in. Fetches what this person may see and remembers it on this phone for the menu.
  async function sync(sb) {
    try { const { data, error } = await sb.rpc('my_apps'); if (error) { if (/my_apps/.test(error.message)) forget(); return; } menu = data; localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* offline: keep the last list */ }
  }
  function forget() { menu = null; try { localStorage.removeItem(KEY); } catch { /* no storage */ } }
  // A link that opens the label printer with these labels ready to check: [{ a: name, b: extra line, place, qr }]
  const label = rows => '/home-label-printer/#labels=' + btoa(unescape(encodeURIComponent(JSON.stringify(rows)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const ICON = '<svg class="i" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>';
  const CSS = `:host{all:initial;position:fixed;inset:0;z-index:2147483000;color-scheme:light dark}*{box-sizing:border-box}
.pg{position:absolute;inset:0;overflow:auto;background:light-dark(#fff,#110D0E);color:light-dark(#171112,#F4EEEC);font:400 17px/1.45 "Instrument Sans",system-ui,-apple-system,sans-serif}
header{position:sticky;top:0;background:inherit;display:flex;align-items:center;gap:4px;padding:calc(8px + env(safe-area-inset-top)) 16px 8px 8px}
h1{margin:0;font:500 22px/1.1 "Bodoni Moda",Didot,"Bodoni 72",Georgia,serif}button{width:44px;height:44px;display:grid;place-items:center;border:0;background:none;color:inherit;cursor:pointer}
main{max-width:640px;margin:auto;padding:12px 20px calc(32px + env(safe-area-inset-bottom));display:grid;gap:12px}
a{display:grid;align-content:end;gap:4px;min-height:116px;padding:16px 18px;background:var(--c);color:var(--k);text-decoration:none}b{font:500 27px/1.1 "Bodoni Moda",Didot,"Bodoni 72",Georgia,serif}
a.who{min-height:52px;align-content:center;background:none;border:1px solid;color:inherit;font-weight:600}
:focus-visible{outline:3px solid currentColor;outline-offset:2px}`;
  function open(here) {
    if (document.querySelector('family-apps')) return;
    const host = document.createElement('family-apps'), was = document.activeElement, r = host.attachShadow({ mode: 'open' });
    const theme = document.documentElement.dataset.theme; if (theme) host.style.colorScheme = theme;
    r.innerHTML = `<style>${CSS}</style><div class="pg" role="dialog" aria-modal="true" aria-label="Our apps"><header><button aria-label="Back"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button><h1>Our apps</h1></header><main><a class="who" href="/family-recipes/home/">Family home</a>${rows().map(([id, name, text, url, c, k]) => `<a href="${url}" style="--c:${c};--k:${k}"${id === here ? ' data-here aria-current="page"' : ''}${/^https/.test(url) ? ' target="_blank" rel="noopener"' : ''}><b>${name}</b><span>${id === here ? 'You are here' : text}</span></a>`).join('') || '<p>No apps have been chosen for you yet.</p>'}${menu?.admin ? '<a class="who" href="/family-recipes/people/">Who sees which app</a>' : ''}</main></div>`;
    const flow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const close = () => { host.remove(); document.documentElement.style.overflow = flow; removeEventListener('keydown', key, true); if (was && was.focus) was.focus(); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } if (e.key === 'Tab') { const f = [...r.querySelectorAll('button,a')], at = f.indexOf(r.activeElement), to = e.shiftKey ? at - 1 : at + 1; e.preventDefault(); f[(to + f.length) % f.length].focus(); } };
    r.querySelector('button').onclick = close;
    r.querySelector('main').onclick = e => { const a = e.target.closest('a'); if (a && 'here' in a.dataset) { e.preventDefault(); close(); } };
    addEventListener('keydown', key, true); document.body.append(host); r.querySelector('button').focus();
  }
  addEventListener('pageshow', e => { if (e.persisted) { const x = document.querySelector('family-apps'); if (x) x.shadowRoot.querySelector('button').click(); } });
  window.FamilyApps = { list: LIST, icon: ICON, open, sync, forget, label, may: id => !Array.isArray(menu?.apps) || menu.apps.some(a => a.id === id) };
})();
