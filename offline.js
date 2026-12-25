// Works without internet: remembers the last data on this device, and lets sw.js keep the pages and pictures.
// Used by Our Recipes, Our Library and the family home page.
(function () {
  'use strict';
  const src = document.currentScript && document.currentScript.src;
  let opening = null;
  const open = () => opening || (opening = new Promise((ok, no) => { const r = indexedDB.open('family-saved', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => { opening = null; no(r.error); }; }));
  const run = (mode, fn) => open().then(d => new Promise((ok, no) => { const t = d.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }));
  const quiet = p => p.catch(e => { console.warn('Not saved on this device', e); return null; });
  const isNet = e => !!e && (e.net || /failed to fetch|load failed|networkerror|network connection|timed out|fetch failed/i.test(e.message || '') || e.name === 'AuthRetryableFetchError' || navigator.onLine === false);
  const box = () => { let b = document.getElementById('net'); if (!b) { b = document.createElement('div'); b.id = 'net'; b.setAttribute('role', 'status'); b.style.cssText = 'display:none;background:#171112;color:#fff;font:600 15px/1.35 "Instrument Sans",system-ui,sans-serif;padding:calc(9px + env(safe-area-inset-top)) 20px 9px;text-align:center'; document.body.prepend(b); } return b; };
  window.Offline = {
    get: k => quiet(run('readonly', s => s.get(k))), set: (k, v) => quiet(run('readwrite', s => s.put(v, k))),
    clear: async () => { await quiet(run('readwrite', s => s.clear())); try { await caches.delete('family-pics'); } catch (e) { /* no cache here */ } },
    isNet,
    // A weak signal can hang for minutes, so every request gets a limit.
    within: (p, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(Object.assign(new Error('The connection timed out.'), { net: true })), ms); Promise.resolve(p).then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); }),
    // Who is signed in on this device, readable without internet. The database still checks everything.
    uid: url => { try { return JSON.parse(localStorage.getItem('sb-' + new URL(url).hostname.split('.')[0] + '-auth-token')).user.id || null; } catch (e) { return null; } },
    say: text => { const b = box(); if (b.textContent !== text) b.textContent = text; b.style.display = text ? '' : 'none'; }
  };
  if ('serviceWorker' in navigator && src && (location.protocol === 'https:' || window.TEST_SW)) addEventListener('load', () => navigator.serviceWorker.register(new URL('sw.js', src).pathname).catch(e => console.warn('No offline copy', e)));
})();
