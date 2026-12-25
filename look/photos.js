// Better photos: enlarges small ones, corrects light and colour, and sharpens. The original always stays;
// the better copy is kept beside it as hd/<name> and the apps show that one when it exists.
window.Photos = (function () {
  'use strict';
  const hd = p => 'hd/' + p;
  function blur(src, w, h, r) { // three box blurs, close to a real blur and quick
    let a = src, b = new Float32Array(src.length); r = Math.max(1, Math.round(r));
    for (let n = 0; n < 3; n++) {
      for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
      const c = new Float32Array(src.length);
      for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += b[Math.min(h - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
      a = c;
    }
    return a;
  }
  // flat: how much uneven light to take out, for a cover photographed on a table.
  function work(ctx, w, h, { flat = 0, sharp = .6, vivid = 1.1 } = {}) {
    const I = ctx.getImageData(0, 0, w, h), D = I.data, n = w * h; let L = new Float32Array(n);
    for (let i = 0, o = 0; i < n; i++, o += 4) L[i] = .299 * D[o] + .587 * D[o + 1] + .114 * D[o + 2];
    const L0 = L.slice();
    if (flat) { const g = blur(L, w, h, Math.max(w, h) / 14), m = [...g.filter((_, i) => i % 997 === 0)].sort((a, b) => a - b), md = m[m.length >> 1] || 128; for (let i = 0; i < n; i++) L[i] = Math.min(255, L[i] * (1 + flat * (Math.min(1.45, Math.max(.74, md / Math.max(1, g[i]))) - 1))); }
    const H = new Uint32Array(256); for (let i = 0; i < n; i++) H[L[i] | 0]++;
    let lo = 0, hi = 255; for (let s = 0; lo < 90 && (s += H[lo]) < n * .004; lo++); for (let s = 0; hi > 150 && (s += H[hi]) < n * .004; hi--);
    const T = new Float32Array(257); for (let i = 0; i < 257; i++) { const t = Math.min(1, Math.max(0, (i - lo) / (hi - lo))), u = t * .82 + .18 * t * t * (3 - 2 * t); T[i] = (u * .75 + Math.min(255, i) / 255 * .25) * 255; }
    for (let i = 0; i < n; i++) { const v = L[i] | 0; L[i] = T[v] + (T[v + 1] - T[v]) * (L[i] - v); }
    const near = blur(L, w, h, Math.max(1, Math.min(w, h) / 800)), wide = blur(L, w, h, Math.min(w, h) / 60);
    for (let i = 0, o = 0; i < n; i++, o += 4) {
      const d = L[i] - near[i], a = Math.max(0, Math.abs(d) - 1.5) * Math.sign(d), v = L[i] + Math.max(-26, Math.min(26, a * sharp * 1.6)) + (L[i] - wide[i]) * .13, add = v - L0[i] * vivid;
      D[o] = D[o] * vivid + add; D[o + 1] = D[o + 1] * vivid + add; D[o + 2] = D[o + 2] * vivid + add;
    }
    ctx.putImageData(I, 0, 0);
  }
  async function improve(blob, o = {}) {
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('This photo could not be opened.')); i.src = url; });
      const W = img.naturalWidth, H = img.naturalHeight, k = Math.min(3, Math.max(1, 1080 / Math.min(W, H)), 1700 / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
      const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, c.width, c.height); work(ctx, c.width, c.height, o);
      return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('This photo could not be saved.')), 'image/jpeg', .86));
    } finally { URL.revokeObjectURL(url); }
  }
  // Signed links for private photos: the better copy when there is one, otherwise the original.
  const first = {}; // links to the originals, for judging how sharp a photo really is
  async function links(sb, ps) {
    const out = {}, raw = {}, better = new Set(); ps = [...new Set(ps)];
    for (let i = 0; i < ps.length; i += 100) {
      const part = ps.slice(i, i + 100), { data, error } = await sb.storage.from('photos').createSignedUrls([...part, ...part.map(hd)], 86400); if (error) throw error;
      for (const x of data) if (x.signedUrl && !x.path.startsWith('hd/')) out[x.path] = raw[x.path] = first[x.path] = x.signedUrl;
      for (const x of data) if (x.signedUrl && x.path.startsWith('hd/')) { out[x.path.slice(3)] = x.signedUrl; better.add(x.path.slice(3)); }
    }
    return { out, raw, better };
  }
  // Makes the better copy of each photo that has none yet. step(done, all, failed) after every photo.
  async function all(sb, ps, o, step, stopped) {
    const { better } = await links(sb, ps), todo = [...new Set(ps)].filter(p => !better.has(p)); let done = 0, bad = 0; step(0, todo.length, 0);
    const one = async () => { for (let p; (p = todo.shift()) && !stopped();) { try { await add(sb, p, null, o); } catch (e) { bad++; console.warn(p, e); } step(++done, done + todo.length, bad); await new Promise(r => setTimeout(r, 30)); } };
    await Promise.all([one(), one()]); return { done, bad };
  }
  async function add(sb, p, blob, o) {
    if (!blob) { const r = await sb.storage.from('photos').download(p); if (r.error) throw r.error; blob = r.data; }
    const { error } = await sb.storage.from('photos').upload(hd(p), await improve(blob, o), { contentType: 'image/jpeg', cacheControl: '31536000' }); if (error && !/exists/i.test(error.message)) throw error;
  }
  return { first, improve, links, all, add, hd };
})();
