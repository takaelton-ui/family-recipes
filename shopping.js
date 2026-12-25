// Where to buy: one list of all ingredients. Each line says Albert Heijn or somewhere else, and holds the link to the AH product.
window.Shopping = function (c) {
  'use strict';
  const { S, db, ui, T, P, esc, $, $$, icon, bar, top, toast, again, lists, shopsOf, foodPic, NEED_SQL } = c, G = window.Groceries;
  const AH = 'https://www.ah.nl/', find = w => AH + 'zoeken?query=' + encodeURIComponent(w);
  const productOf = k => (db.ah || []).find(x => x.key === k);
  // 'ah', 'else' or '' when nobody has said it yet. A saved product or shop link says it as well.
  function place(k) { const b = (db.buyAt || []).find(x => x.key === k); if (b) return b.ah ? 'ah' : 'else'; return productOf(k) ? 'ah' : (db.shops || []).some(x => x.key === k) ? 'else' : ''; }
  let rows = [], active = '', more = 60, wants = new Map(), timer = null, saving = Promise.resolve();
  const F = { '': ['All', () => true], none: ['Not chosen', x => !place(x.k)], ah: ['Albert Heijn', x => place(x.k) === 'ah'], link: ['AH, no link yet', x => place(x.k) === 'ah' && !productOf(x.k)], else: ['Elsewhere', x => place(x.k) === 'else'] };
  const all = () => c.stuff();
  // What our AH receipts or a saved product tell is AH; what the special shops are for is somewhere else.
  const guess = x => (db.usuals || []).some(u => u.key === x.k) ? 'ah' : window.Extras.kindsOf(x.en, x.nl).length ? 'else' : '';

  function line(x) {
    const p = productOf(x.k), at = place(x.k), nl = x.nl || x.en, others = shopsOf(x.k).filter(s => !s.ah), pick = (v, l) => `<button data-do="buyat" data-k="${esc(x.k)}" data-v="${v}" aria-pressed="${at === v}">${l}</button>`;
    return `<li data-k="${esc(x.k)}" class="${active === x.k ? 'now' : ''}"><div class="who">${foodPic(x.k, false, x.mine)}<span><b>${esc(x.en || x.nl)}</b>${x.nl && x.nl !== x.en ? `<small lang="nl">${esc(x.nl)}</small>` : ''}</span><span class="where" role="group" aria-label="Where to buy ${esc(x.en)}">${pick('ah', 'AH')}${pick('else', 'Elsewhere')}</span></div>
      ${at === 'else' ? (others.length ? `<p class="at">${others.map(o => `<a href="${esc(c.safeUrl(o.url))}" target="_blank" rel="noopener noreferrer">${esc(o.shop)}</a>`).join(', ')}</p>` : c.tip(x.en, x.nl).replace(/^<small class="why">Not at AH\? /, '<p class="at">').replace(/<\/small>$/, '</p>'))
        : p ? `<p class="at">${icon('check')}<a lang="nl" href="${AH}producten/product/wi${p.product_id}" target="_blank" rel="noopener noreferrer">${esc(p.name || 'Product ' + p.product_id)}</a><button class="link" data-do="ahforget" data-k="${esc(x.k)}">Change</button></p>`
          : `<div class="get"><a class="mini" data-find="${esc(x.k)}" href="${esc(find(nl))}" target="_blank" rel="noopener noreferrer">${icon('search')}Search AH</a><button class="mini" data-do="ahpaste" data-k="${esc(x.k)}">${icon('link')}Paste link</button></div>`}</li>`;
  }
  const chosen = () => { const q = T.norm(ui.buyq || '').split(' ').filter(Boolean); return all().filter(x => F[ui.buyf || ''][1](x) && q.every(w => c.hits(T.norm(x.en + ' ' + x.nl), w))); };
  const list = () => rows.slice(0, more).map(line).join('') || '<li><p>Nothing here.</p></li>';
  const count = () => { const xs = all(), n = k => xs.filter(F[k][1]).length, done = xs.filter(x => productOf(x.k)).length; return { xs, n, done }; };
  const chips = () => { const { n } = count(); return Object.keys(F).map(k => `<button data-do="buyf" data-k="${k}" aria-pressed="${(ui.buyf || '') === k}">${F[k][0]}<small>${n(k)}</small></button>`).join(''); };
  const moreBtn = () => rows.length > more ? `<button class="btn second" data-do="buymore">Show more (${rows.length - more})</button>` : '';
  function fresh(k) { // one line and the numbers, so the page does not jump
    const li = $(`.buy li[data-k="${CSS.escape(k)}"]`), x = all().find(y => y.k === k); if (li && x) li.outerHTML = line(x); const t = $('#buychips'); if (t) t.innerHTML = chips();
  }
  function redraw() { rows = chosen(); const b = $('.buy'); if (b) { b.innerHTML = list(); $('#buymore').innerHTML = moreBtn(); $('#buychips').innerHTML = chips(); } }

  const views = {
    buy: () => {
      if (!db.buyAt || !db.ah) return bar('Where we buy it') + `<main class="page"><p>${NEED_SQL}</p></main>`;
      rows = chosen(); const easy = all().filter(x => !place(x.k) && guess(x)).length;
      return bar('Where we buy it') + `<main class="page wide"><p>Choose AH or Elsewhere. For AH: tap Search AH, copy the link of the product you buy, come back and tap Paste link.</p>
        <label class="search">${icon('search')}<input id="buyq" type="search" aria-label="Search ingredients" placeholder="English or Dutch" value="${esc(ui.buyq || '')}"></label>
        ${easy ? `<button class="btn second" data-do="buyeasy">Fill in ${easy} for me</button><p class="muted small">AH for what was on your AH receipts, elsewhere for ingredients from special shops. You can change each one.</p>` : ''}
        <button class="link" data-do="buymany">Add many links at once, on a computer</button>
        <div class="tags states" id="buychips" role="group" aria-label="Show">${chips()}</div><ul class="buy">${list()}</ul><div id="buymore">${moreBtn()}</div></main>`;
    },
    buymany: () => {
      const m = ui.many;
      if (!m) return bar('Add many links') + `<main class="page"><ol class="how"><li>On a computer, open <a href="${AH}" target="_blank" rel="noopener noreferrer">ah.nl</a>, sign in and go to <b>Eerder gekocht</b> or one of your lists. Scroll down until you see everything.</li><li>Select the whole page (Ctrl+A or Cmd+A) and copy it (Ctrl+C or Cmd+C).</li><li>Click in the box below and paste (Ctrl+V or Cmd+V).</li></ol><p class="muted">The app matches the products to your ingredients. You check them before anything is saved.</p><div id="manybox" contenteditable="true" role="textbox" aria-label="Paste the copied page here" data-hint="Paste here"></div><p class="say" role="status" id="manysay"></p></main>`;
      return bar('Check the matches') + `<main class="page wide"><p>${m.products} products found. ${m.rows.length ? `${m.rows.length} ${m.rows.length === 1 ? 'ingredient has' : 'ingredients have'} a possible match. Untick what is wrong.` : 'None of them matches an ingredient without a link.'}</p><ul class="match">${m.rows.map((r, i) => `<li><label><input type="checkbox" data-m="${i}" ${r.on ? 'checked' : ''}><span><b>${esc(r.x.en)}</b><small lang="nl">${esc(r.x.nl)}</small></span></label><select data-ms="${i}" aria-label="Product for ${esc(r.x.en)}" lang="nl">${r.ps.map((p, j) => `<option value="${j}" ${j === r.at ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></li>`).join('')}</ul>${m.rows.length ? `<div class="dock"><button class="btn" data-do="manysave">Save the ticked ones</button></div>` : '<button class="btn second" data-do="manyagain">Paste another page</button>'}</main>`;
    }
  };

  async function put(k, p) { // the product someone chose
    const x = all().find(y => y.k === k), row = { key: k, product_id: p.id, name: p.name.slice(0, 120) };
    await S.ahSave(row); db.ah = db.ah.filter(y => y.key !== k).concat(row);
    if (place(k) !== 'ah') { await S.buySave([{ key: k, ah: true }]); db.buyAt = db.buyAt.filter(y => y.key !== k).concat({ key: k, ah: true }); }
    active = ''; fresh(k); toast('Saved for ' + (x ? x.en || x.nl : k) + (p.name ? ': ' + p.name : ''));
  }
  async function take(k, text) {
    const x = G.shopLink(text), p = G.product(text); if (x && x.ah) return put(k, { id: x.ah.id, name: x.name || x.ah.name }); if (p && /ah\.nl/i.test(text)) return put(k, p);
    if (x && x.shop !== 'Albert Heijn') { toast('This link is from ' + x.shop + ', not from Albert Heijn. Choose Elsewhere, then open the ingredient to save it.', true); return; }
    toast(text.trim() ? 'This is not the link of an AH product. Open the product first, then copy its link.' : 'Nothing was copied yet. Copy the link of the product first.', true);
  }
  function box(k) { // when the browser does not let the app read what was copied
    const g = $(`.buy li[data-k="${CSS.escape(k)}"] .get`); if (!g || $('input', g)) return; g.insertAdjacentHTML('beforeend', `<input class="put" data-put="${esc(k)}" inputmode="url" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Paste the link here" placeholder="Paste the link here">`); $('input', g).focus();
  }
  function flush() { // choices are sent together, a moment after the last tap
    clearTimeout(timer); const xs = [...wants].map(([key, ah]) => ({ key, ah })); if (!xs.length) return saving; wants = new Map();
    return saving = saving.catch(() => {}).then(() => S.buySave(xs)).catch(async e => { toast(navigator.onLine === false ? 'No connection. Your last choices were not saved.' : 'Your last choices were not saved. ' + e.message, true); await lists().catch(() => {}); if (top().v === 'buy') redraw(); });
  }
  const mark = (k, ah) => { db.buyAt = db.buyAt.filter(x => x.key !== k).concat({ key: k, ah }); wants.set(k, ah); clearTimeout(timer); timer = setTimeout(flush, 700); };
  addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  // ---------- many at once ----------
  const plain = s => T.norm(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/'s\b/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(w => w.length > 1 && !/^\d/.test(w)), stem = w => w.length > 4 ? w.replace(/(?:en|es|s|e)$/, '').replace(/([aeou])\1/g, '$1') : w;
  const FILL = new Set(['ah', 'biologisch', 'bio', 'terra', 'excellent', 'verse', 'vers', 'nederlandse', 'de', 'het', 'van', 'met', 'en', 'los', 'per', 'stuk', 'grootverpakking', 'pack', 'stuks', 'gram', 'kg', 'ml', 'cl', 'st', 'voordeelverpakking']);
  function products(html, text) {
    const m = new Map(), add = (href, label) => { const p = G.product(href); if (!p || !/wi\d/i.test(href)) return; const name = p.name || String(label || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!m.has(p.id) || !m.get(p.id).name) m.set(p.id, { id: p.id, name }); };
    if (html) for (const a of new DOMParser().parseFromString(html, 'text/html').querySelectorAll('a[href*="/producten/product/wi"]')) add(a.getAttribute('href'), a.getAttribute('title') || a.textContent);
    for (const u of String(text || '').match(/https?:\/\/[^\s<>"]*ah\.nl\/producten\/product\/wi\d+[^\s<>"]*/gi) || []) add(u, '');
    return [...m.values()].filter(p => p.name);
  }
  function match(ps, xs) {
    const words = ps.map(p => ({ p, w: plain(p.name).filter(w => !FILL.has(w)).map(stem) }));
    return xs.map(x => {
      const want = plain(x.nl || x.en).filter(w => !FILL.has(w)).map(stem); if (!want.length) return null;
      const got = words.map(({ p, w }) => { const each = want.map(q => w.includes(q) ? 1 : q.length > 3 && w.some(y => y.endsWith(q)) ? 0.7 : 0); return each.every(Boolean) ? { p, score: each.reduce((a, b) => a + b, 0) / Math.max(want.length, w.length) } : null; }).filter(Boolean).sort((a, b) => b.score - a.score || a.p.name.length - b.p.name.length);
      return got.length ? { x, ps: got.slice(0, 8).map(g => g.p), at: 0, on: got[0].score >= 0.5 } : null;
    }).filter(Boolean).sort((a, b) => b.on - a.on || a.x.en.localeCompare(b.x.en));
  }

  const acts = {
    buy: () => { more = 60; active = ''; return c.go('buy'); }, buyf: b => { ui.buyf = b.dataset.k; more = 60; redraw(); }, buymore: () => { more += 60; redraw(); },
    buyat: b => { const { k, v } = b.dataset; if (place(k) === v) return; mark(k, v === 'ah'); fresh(k); const n = $(`.buy li[data-k="${CSS.escape(k)}"] [data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); },
    buyeasy: async () => { const xs = all().filter(x => !place(x.k) && guess(x)).map(x => ({ key: x.k, ah: guess(x) === 'ah' })); await S.buySave(xs); await lists(); again(); toast(xs.filter(x => x.ah).length + ' set to AH, ' + xs.filter(x => !x.ah).length + ' to elsewhere'); },
    ahpaste: async b => { const k = b.dataset.k; let t; try { t = await navigator.clipboard.readText(); } catch (e) { return box(k); } if (!G.product(t) && !G.shopLink(t)) box(k); await take(k, t); },
    ahforget: async b => { const k = b.dataset.k; if (place(k) !== 'ah' || !(db.buyAt || []).some(x => x.key === k)) mark(k, true); await S.ahDrop(k); db.ah = db.ah.filter(x => x.key !== k); fresh(k); },
    buymany: () => { ui.many = null; return c.go('buymany'); }, manyagain: () => { ui.many = null; again(); },
    manysave: async () => { const xs = ui.many.rows.filter(r => r.on); if (!xs.length) { toast('Tick at least one.', true); return; } await S.ahSave(xs.map(r => ({ key: r.x.k, product_id: r.ps[r.at].id, name: r.ps[r.at].name.slice(0, 120) }))); await S.buySave(xs.map(r => ({ key: r.x.k, ah: true }))); await lists(); ui.many = null; await c.back(); toast(xs.length + (xs.length === 1 ? ' link saved' : ' links saved')); }
  };
  document.addEventListener('click', e => { const a = e.target.closest('[data-find]'); if (!a) return; active = a.dataset.find; $$('.buy li').forEach(x => x.classList.toggle('now', x.dataset.k === active)); });
  document.addEventListener('input', e => { if (e.target.id === 'buyq') { ui.buyq = e.target.value; more = 60; redraw(); } if (e.target.dataset.m) ui.many.rows[+e.target.dataset.m].on = e.target.checked; });
  document.addEventListener('change', e => { const d = e.target.dataset; if (d.ms) { const r = ui.many.rows[+d.ms]; r.at = +e.target.value; r.on = true; $(`[data-m="${d.ms}"]`).checked = true; } if (d.put && e.target.value) take(d.put, e.target.value).catch(x => toast(x.message, true)); });
  document.addEventListener('paste', e => {
    const v = top().v, d = e.clipboardData; if (!d) return;
    if (v === 'buymany' && !ui.many) {
      e.preventDefault(); const ps = products(d.getData('text/html'), d.getData('text/plain')); if (!ps.length) { $('#manysay').textContent = 'No AH products were found in this. Copy the whole page with the products on it.'; return; }
      ui.many = { products: ps.length, rows: match(ps, all().filter(x => !productOf(x.k) && place(x.k) !== 'else')) }; again(); scrollTo(0, 0); return;
    }
    if (v !== 'buy') return; const k = e.target.dataset && e.target.dataset.put || (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) ? '' : active); if (!k) return; e.preventDefault(); take(k, d.getData('text/plain')).catch(x => toast(x.message, true)); // Ctrl+V after Search AH
  });
  return { views, acts, place };
};
