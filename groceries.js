// Works out the grocery list: what the planned recipes need, minus what is at home, plus what is low, out or added by hand.
(function (root) {
  'use strict';
  const LIQUID = /^(Milk|Almond milk|Buttermilk|Cream|Water|Coconut milk|Apple juice|White wine|Red wine|Beer|Oranges|.* oil|.* vinegar|Vinegar)$/;
  const CUP = { Flour: 120, 'Bread flour': 120, 'Self-raising flour': 120, 'Wholemeal flour': 120, 'Buckwheat flour': 120, 'Almond flour': 100, Cornmeal: 140, Sugar: 200, 'Brown sugar': 200, 'Icing sugar': 120, Butter: 227, Oats: 90, Rice: 185, Ghee: 218, Yoghurt: 245, 'Greek yoghurt': 245, 'Sour cream': 240, Mayonnaise: 230, Honey: 340, Cheddar: 113, Mozzarella: 113, Gruyere: 113, Parmesan: 100, Walnuts: 120 }; // grams in a US cup
  const VOL = { ml: 1, cl: 10, dl: 100, l: 1000, tsp: 5, tbsp: 15, cup: 240 }, MASS = { mg: .001, g: 1, kg: 1000, oz: 28.35, lb: 453.6 };
  const MANY = { cup: 'cups', slice: 'slices', can: 'cans', jar: 'jars', pack: 'packs', bunch: 'bunches', handful: 'handfuls', sprig: 'sprigs', clove: 'cloves', pinch: 'pinches' };
  const NL = { cup: ['kop', 'koppen'], tsp: ['tl', 'tl'], tbsp: ['el', 'el'], slice: ['plak', 'plakken'], can: ['blik', 'blikken'], jar: ['pot', 'potten'], pack: ['pak', 'pakken'], bunch: ['bosje', 'bosjes'], handful: ['handvol', 'handvol'], sprig: ['takje', 'takjes'], clove: ['teentje', 'teentjes'], pinch: ['snufje', 'snufjes'] };
  const round = n => n < 10 ? Math.ceil(n) : n < 100 ? Math.ceil(n / 5) * 5 : Math.ceil(n / 10) * 10;
  const big = (n, a, b) => n >= 1000 ? Math.round(n / 10) / 100 + ' ' + b : round(n) + ' ' + a;
  // [{ n, unit }] of one ingredient -> { en: "500 g", nl: "500 g" }
  function total(en, xs, T) {
    const by = new Map(), plus = (k, n) => by.set(k, (by.get(k) || 0) + n); let about = false;
    for (const { n, unit } of xs) {
      if (MASS[unit]) { plus('g', n * MASS[unit]); if (unit === 'oz' || unit === 'lb') about = true; }
      else if (VOL[unit] && CUP[en]) { plus('g', n * VOL[unit] / 240 * CUP[en]); about = true; }
      else if (VOL[unit] && (LIQUID.test(en) || !['tsp', 'tbsp', 'cup'].includes(unit))) { plus('ml', n * VOL[unit]); if (unit === 'cup') about = true; }
      else plus(unit || '', n);
    }
    if (by.has('tsp') && (by.has('tbsp') || by.get('tsp') >= 6)) { plus('tbsp', by.get('tsp') / 3); by.delete('tsp'); }
    const say = nl => [...by].map(([u, n]) => u === 'g' ? big(n, 'g', 'kg') : u === 'ml' ? big(n, 'ml', 'l') : (u ? T.scale(String(n < 1 ? Math.round(n * 1000) / 1000 : Math.ceil(n * 4 - .02) / 4), 1, u) : String(Math.ceil(n - 1e-6))) + (u ? ' ' + (nl && NL[u] ? NL[u][n > 1 ? 1 : 0] : n > 1 && MANY[u] || u) : '')).join(' + ').replace(/(\d)\.(\d)/g, nl ? '$1,$2' : '$1.$2');
    return by.size ? { en: (about ? 'about ' : '') + say(false), nl: (about ? 'ca. ' : '') + say(true) } : { en: '', nl: '' };
  }
  // stockFor(key) -> { s, swap } or undefined; keyOf(name) -> ingredient key
  function build({ plan, recipes, stock, rows, stockFor, keyOf, P, T }) {
    const needs = new Map(), state = new Map(rows.map(r => [r.key, r])), items = new Map(), have = [];
    for (const p of plan) {
      const r = recipes.find(x => x.id === p.recipe_id); if (!r) continue;
      const k = p.servings / (r.servings || 1);
      for (const i of r.ingredients) if (!('head' in i)) for (const m of P.matches(i)) {
        const key = m.en.trim().toLowerCase().slice(0, 120); if (key === 'water') continue;
        if (!needs.has(key)) needs.set(key, { key, m, xs: [], lines: [], from: new Set() });
        const o = needs.get(key), n = T.amount(i.amount), unit = m.en === 'Garlic' && /clove|teen/i.test(i.en + i.nl) && !i.unit ? 'clove' : i.unit || '';
        if (n > 0) o.xs.push({ n: n * k, unit });
        o.from.add(r.title); o.lines.push({ title: r.title, text: [T.scale(i.amount, k, i.unit), i.unit, i.en || i.nl].filter(Boolean).join(' ') + (i.note ? ', ' + i.note : '') });
      }
    }
    const add = (key, x) => { const o = items.get(key); if (o) o.why.push(...x.why); else items.set(key, { key, amt: { en: '', nl: '' }, lines: [], done: false, ...x }); };
    for (const o of needs.values()) {
      const at = stockFor(o.key), amt = total(o.m.en, o.xs, T), base = { en: o.m.en, nl: o.m.nl || '', grp: o.m.group, amt, lines: o.lines, why: [...o.from], known: !o.m.loose };
      if (at && !(state.get(o.key) || {}).wanted) have.push({ key: o.key, ...base, note: at.swap ? 'Use ' + at.s.en : at.s.status === 'low' ? 'Running low' : '' });
      if (!at || at.s.status === 'low' && !at.swap || (state.get(o.key) || {}).wanted) add(o.key, base);
    }
    for (const s of stock) if (s.status === 'low' || s.status === 'out') {
      const key = keyOf(s.counts) || s.en.toLowerCase(), at = keyOf(s.counts) && stockFor(key);
      if (at && !at.swap && at.s.status === 'in') continue; // another product still covers it
      const m = P.exact(key), x = items.get(key); add(key, { en: m ? m.en : s.en, nl: m ? m.nl : s.nl, grp: s.grp, why: [(s.status === 'low' ? 'Running low' : 'Used up') + (s.brand ? ', ' + s.brand : '')], known: true }); (x || items.get(key)).stock = s.id;
    }
    for (const r of rows) if (r.wanted && !items.has(r.key)) items.set(r.key, { key: r.key, en: r.en, nl: r.nl, grp: r.grp, amt: { en: r.amount, nl: r.amount }, lines: [], why: [], known: !!P.exact(r.key), manual: true });
    for (const o of items.values()) { const r = state.get(o.key); if (r) { o.done = r.done; o.wanted = r.wanted; if (r.wanted && r.amount && !o.manual) o.amt = { en: [o.amt.en, r.amount].filter(Boolean).join(' + '), nl: [o.amt.nl, r.amount].filter(Boolean).join(' + ') }; if (r.hidden && !r.wanted) items.delete(o.key); } }
    const group = g => { const n = P.GROUPS.indexOf(g); return n < 0 ? 99 : n; }, sort = (a, b) => group(a.grp) - group(b.grp) || a.en.localeCompare(b.en);
    const shown = new Set([...items.values()].map(i => i.key));
    return { items: [...items.values()].sort(sort), have: have.filter(h => !shown.has(h.key)).sort(sort) };
  }
  // The product number in a link or text from Albert Heijn, with the name if the link holds one.
  function product(text) {
    const s = String(text || '').trim(), m = s.match(/\bwi(\d{1,7})(?:\/([a-z0-9-]+))?/i) || s.match(/^(\d{2,7})$/); if (!m) return null;
    const name = (m[2] || '').replace(/-/g, ' ').replace(/^ah\b/i, 'AH').trim();
    return { id: +m[1], name: name && name[0].toUpperCase() + name.slice(1) };
  }
  // A pasted link of any shop, also as "[title](link)" or a title followed by the link -> { url, name, shop }
  const SHOPS = { 'ah.nl': 'Albert Heijn', 'jumbo.com': 'Jumbo', 'plus.nl': 'PLUS', 'dirk.nl': 'Dirk', 'lidl.nl': 'Lidl', 'aldi.nl': 'ALDI', 'hoogvliet.com': 'Hoogvliet', 'coop.nl': 'Coop', 'spar.nl': 'SPAR', 'ekoplaza.nl': 'Ekoplaza', 'odin.nl': 'Odin', 'picnic.app': 'Picnic', 'sligro.nl': 'Sligro', 'hanos.nl': 'HANOS', 'makro.nl': 'Makro', 'amazingoriental.com': 'Amazing Oriental', 'tjinstoko.eu': "Tjin's Toko", 'bol.com': 'bol', 'amazon.nl': 'Amazon', 'action.com': 'Action', 'hema.nl': 'HEMA', 'ikea.com': 'IKEA', 'kruidvat.nl': 'Kruidvat', 'hollandandbarrett.nl': 'Holland & Barrett' };
  function shopLink(text) {
    const s = String(text || '').trim(), md = s.match(/\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/), raw = md ? md[2] : (s.match(/https?:\/\/[^\s<>"]+/) || [])[0]; if (!raw) return null;
    let u; try { u = new URL(raw); } catch (e) { return null; } if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.username) return null;
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|gclid|fbclid|msclkid|gad_|srsltid)/i.test(k)) u.searchParams.delete(k);
    const host = u.hostname.replace(/^www\./, ''), dom = Object.keys(SHOPS).find(d => host === d || host.endsWith('.' + d)), shop = dom ? SHOPS[dom] : host;
    let name = (md ? md[1] : s.replace(raw, '')).replace(/\s+/g, ' ').trim().split(/\s+[|–—]\s+/)[0].replace(/\s+(?:bestellen|kopen|online)$/i, '').trim();
    if (!name) { try { name = decodeURIComponent(u.pathname.split('/').filter(x => /[a-z]{3}/i.test(x) && !/^wi\d+$/.test(x)).pop() || ''); } catch (e) { name = ''; } name = name.replace(/\.(html?|php|aspx)$/i, '').replace(/[-_+]+/g, ' ').replace(/\b\d{5,}\b/g, '').trim(); }
    name = name.replace(/^ah\b/i, 'AH'); return { url: u.href.slice(0, 2000), shop: shop.slice(0, 80), name: (name ? name[0].toUpperCase() + name.slice(1) : '').slice(0, 160), ah: dom === 'ah.nl' ? product(u.href) : null };
  }
  // AH takes at most 25 products in one link.
  function baskets(xs) { const by = new Map(), out = []; for (const x of xs) if (x.n > 0) by.set(x.id, (by.get(x.id) || 0) + x.n); const all = [...by]; for (let i = 0; i < all.length; i += 25) out.push({ n: Math.min(25, all.length - i), url: 'https://www.ah.nl/mijnlijst/add-multiple?' + all.slice(i, i + 25).map(([id, n]) => 'p=' + id + ':' + n).join('&') }); return out; }
  root.Groceries = { shopLink, build, total, product, baskets, CUP };
})(typeof window === 'undefined' ? globalThis : window);
