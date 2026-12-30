// One ingredient can be at home in several packs: other brands, other sizes, other dates.
// A pack is { n, brand, size, date, out, count }; count is how many of this pack there are, left out when it is one. Its photos are saved under "leeks", "leeks #back", "leeks #2", "leeks #2 #side"…
(function (root) {
  const SIDES = ['back', 'side'], MOST = 20;
  const flat = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[×*]/g, 'x').replace(/,(?=\d)/g, '.').replace(/[^a-z0-9.]+/g, '');
  const size = t => flat(t).replace(/(gram|gr)$/, 'g').replace(/(liter|litre|ltr)$/, 'l').replace(/(stuks|stuk|pieces|piece|pcs|st)$/, 'pcs');
  const key = (k, n, side) => k + (n > 1 ? ' #' + n : '') + (side ? ' #' + side : '');
  function where(k, full) { // which pack and side a photo belongs to
    if (full !== k && !full.startsWith(k + ' #')) return null; const m = full.slice(k.length).match(/^(?: #(\d+))?(?: #(back|side))?$/); return m && { n: +(m[1] || 1), side: m[2] || '' };
  }
  // All packs: what is written down, and photos that have nothing written down yet.
  function list(s, k, photos) {
    const xs = (Array.isArray(s.packs) ? s.packs : []).filter(p => p && p.n >= 1).map(p => ({ n: +p.n, brand: p.brand || '', size: p.size || '', date: p.date || '', out: !!p.out, ...(p.count > 1 ? { count: Math.min(999, Math.round(p.count)) } : {}) }));
    if (!xs.length && (s.brand || s.pack || s.best_before)) xs.push({ n: 1, brand: s.brand || '', size: s.pack || '', date: s.best_before || '', out: s.status === 'out' });
    for (const f of photos) { const w = where(k, f.key); if (w && !xs.some(p => p.n === w.n)) xs.push({ n: w.n, brand: '', size: '', date: '', out: false }); }
    return xs.sort((a, b) => a.n - b.n);
  }
  const name = t => flat(t).replace(/\./g, ''), parts = t => [size(t), ...size(t).split('x')];
  const brandOk = (a, b) => { a = name(a); b = name(b); return !a || !b || a.includes(b) || b.includes(a); };
  // Two sides of one pack: the back often gives the weight of one sachet, the front the whole pack.
  const oneThing = (a, b) => brandOk(a.brand, b.brand) && (!size(a.size) || !size(b.size) || parts(a.size).includes(size(b.size)) || parts(b.size).includes(size(a.size)));
  // A pack we already have: the brand is known on both, and the size does not say otherwise.
  const known = (xs, f) => xs.find(p => name(p.brand) && name(f.brand) && brandOk(p.brand, f.brand) && (!size(p.size) || !size(f.size) || size(p.size) === size(f.size)));
  const next = xs => { let n = 1; while (xs.some(p => p.n === n)) n++; return n; };
  const uniq = (xs, max, same) => { const out = []; for (const x of xs) if (x && !out.some(y => same(y) === same(x))) out.push(x); let t = out.join(', '); return t.length > max ? t.slice(0, max - 1) + '…' : t; };
  // What the ingredient itself shows: all brands and sizes at home, and the first date.
  function sum(xs) { const at = xs.filter(p => !p.out); return { packs: xs.slice(0, MOST), brand: uniq(at.map(p => p.brand), 120, name), pack: uniq(at.map(p => p.size), 60, size), best_before: at.map(p => p.date).filter(Boolean).sort()[0] || null }; }
  const title = p => [p.brand, p.size].filter(Boolean).join(', ') || 'Pack ' + p.n;
  // Sets how many there are. None left means used up, and more again means a new one, so the old date no longer counts.
  function setCount(p, c) { c = Math.max(0, Math.min(999, Math.round(c) || 0)); if (!c) p.out = true; else { if (p.out) p.date = ''; p.out = false; } if (c > 1) p.count = c; else delete p.count; return p; }
  const amount = p => p.out ? 0 : p.count || 1;
  root.Packs = { setCount, amount, SIDES, MOST, key, where, list, known, oneThing, next, sum, title };
})(typeof window === 'undefined' ? globalThis : window);
