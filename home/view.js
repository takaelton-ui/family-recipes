'use strict';
// Shows a PDF or an Excel file on the page, without downloading it. Loaded by files.js when a file is opened.
window.FileView = (() => {
  const V = '/family-recipes/vendor/', h = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  let stop = () => {};
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });

  // ---------- PDF: only the pages near the screen are drawn, so a long manual stays light on a phone ----------
  async function pdf(file, el, zoomBar) {
    const lib = await import(V + 'pdf/pdf.min.mjs?v=6.5.438'); lib.GlobalWorkerOptions.workerSrc = V + 'pdf/pdf.worker.min.mjs?v=6.5.438';
    const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }), doc = await task.promise; if (!el.isConnected) return task.destroy();
    const first = (await doc.getPage(1)).getViewport({ scale: 1 }), root = el.closest('#filebox'), near = new Set(); let zoom = 1, gone = false;
    el.innerHTML = `<div class="sheets">${Array.from({ length: doc.numPages }, (_, i) => `<div class="pg" data-n="${i + 1}" role="img" aria-label="Page ${i + 1} of ${doc.numPages}" style="aspect-ratio:${first.width}/${first.height}"></div>`).join('')}</div>`;
    const box = el.firstChild, pages = [...box.children];
    async function draw(d) {
      const w = d.clientWidth, key = String(w); if (gone || d.dataset.w === key || d.dataset.busy) return; d.dataset.busy = 1;
      try {
        const p = await doc.getPage(+d.dataset.n), v1 = p.getViewport({ scale: 1 }), dpr = Math.min(devicePixelRatio || 1, 2), v = p.getViewport({ scale: Math.min(w * dpr, 2600) / v1.width }), c = document.createElement('canvas');
        d.style.aspectRatio = v1.width + '/' + v1.height; c.width = Math.round(v.width); c.height = Math.round(v.height); await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise;
        const links = (await p.getAnnotations()).filter(a => a.subtype === 'Link' && /^https?:/.test(a.url || '')); if (gone || !near.has(d)) return; d.replaceChildren(c);
        for (const a of links) { const [x1, y1, x2, y2] = [...v1.convertToViewportPoint(a.rect[0], a.rect[1]), ...v1.convertToViewportPoint(a.rect[2], a.rect[3])], k = document.createElement('a'); k.href = a.url; k.target = '_blank'; k.rel = 'noopener'; k.setAttribute('aria-label', 'Open the shop page'); k.style.cssText = `left:${Math.min(x1, x2) / v1.width * 100}%;top:${Math.min(y1, y2) / v1.height * 100}%;width:${Math.abs(x2 - x1) / v1.width * 100}%;height:${Math.abs(y2 - y1) / v1.height * 100}%`; d.append(k); }
        d.dataset.w = key;
      } catch (e) { d.dataset.w = key; if (!gone) console.error(e); } finally { delete d.dataset.busy; }
      if (!gone && near.has(d) && d.dataset.w !== String(d.clientWidth)) draw(d);
    }
    const eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { near.add(e.target); draw(e.target); } else { near.delete(e.target); e.target.replaceChildren(); delete e.target.dataset.w; } }, { root, rootMargin: '900px 0px' });
    pages.forEach(p => eye.observe(p)); const again = () => near.forEach(draw); addEventListener('resize', again);
    zoomBar(d => { const next = Math.min(3, Math.max(1, zoom + d)); if (next === zoom) return { first: zoom <= 1, last: zoom >= 3 }; const at = (root.scrollTop - box.offsetTop) / box.offsetHeight, side = (box.parentNode.scrollLeft + el.clientWidth / 2) / box.offsetWidth; zoom = next; box.style.width = zoom * 100 + '%'; root.scrollTop = box.offsetTop + at * box.offsetHeight; el.scrollLeft = side * box.offsetWidth - el.clientWidth / 2; again(); return { first: zoom <= 1, last: zoom >= 3 }; }, { first: true, last: false });
    stop = () => { gone = true; eye.disconnect(); removeEventListener('resize', again); task.destroy(); };
  }

  // ---------- Excel: every tab as a table, with its colours, links and drawings ----------
  async function excel(file, el) {
    if (!window.XLSX) await script(V + 'xlsx.core.min.js?v=0.18.5');
    const X = window.XLSX, wb = X.read(await file.arrayBuffer(), { cellStyles: true, bookFiles: true }), urls = []; if (!el.isConnected) return;
    const text = p => { const f = wb.files?.[p]; if (!f) return ''; const c = f.content; return typeof c === 'string' ? c : new TextDecoder().decode(new Uint8Array(c)); };
    // The pictures of a tab: sheet -> drawing -> media.
    const pics = i => { const rel = (p, t) => [...text(p).matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).filter(m => m.includes('/' + t + '"')).map(m => (m.match(/Target="([^"]+)"/) || [])[1]).filter(Boolean).map(u => u.startsWith('/') ? u.slice(1) : 'xl/' + u.replace(/^(\.\.\/)+/, '')); return rel(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, 'drawing').flatMap(d => rel(d.replace('drawings/', 'drawings/_rels/') + '.rels', 'image')).map(m => { const c = wb.files[m]?.content; if (!c) return ''; const u = URL.createObjectURL(new Blob([typeof c === 'string' ? Uint8Array.from(c, x => x.charCodeAt(0)) : new Uint8Array(c)], { type: /\.jpe?g$/.test(m) ? 'image/jpeg' : 'image/png' })); urls.push(u); return u; }).filter(Boolean); };
    const seen = new Map(), dark = c => { const [r, g, b] = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); return r * .3 + g * .59 + b * .11 < 140; };
    function table(name) {
      const s = wb.Sheets[name], i = wb.SheetNames.indexOf(name), im = seen.get(name) || pics(i); seen.set(name, im); let out = '';
      if (s?.['!ref']) {
        const r = X.utils.decode_range(s['!ref']), at = (y, x) => s[X.utils.encode_cell({ r: y, c: x })], full = c => c && c.v !== undefined && c.v !== '', swatch = c => { const f = c?.s?.fgColor?.rgb; return c?.s?.patternType === 'solid' && /^([0-9A-F]{2})?[0-9A-F]{6}$/i.test(f || '') ? f.slice(-6) : ''; };
        const cols = [], rows = []; for (let x = r.s.c; x <= r.e.c; x++) for (let y = r.s.r; y <= r.e.r; y++) if (full(at(y, x)) || swatch(at(y, x))) { cols.push(x); break; }
        for (let y = r.s.r; y <= r.e.r; y++) if (cols.some(x => full(at(y, x)) || swatch(at(y, x)))) rows.push(y);
        const cell = c => { const v = full(c) ? h(c.w ?? c.v) : '', u = c?.l?.Target; return u && /^https?:/.test(u) ? `<a href="${h(u)}" target="_blank" rel="noopener">${v}</a>` : v; };
        // The instructions: a title, bars with a heading, and steps with a number in front.
        if (name === 'Instructions' && cols.length === 2) { let n = 0; out = `<div class="prose ins">${rows.map(y => { const [b, c] = cols.map(x => at(y, x)), v = full(b) ? h(b.v) : '', w = cell(c); if (swatch(b)) return `<h3>${v}</h3>`; if (v && !w) return n++ ? `<p class="soft">${v}</p>` : ''; return v ? `<p class="hd"><i>${v}</i>${w}</p>` : `<p class="tx">${w}</p>`; }).join('')}</div>`; }
        else if (cols.length === 1) out = `<div class="prose">${rows.map(y => `<p>${cell(at(y, cols[0]))}</p>`).join('')}</div>`;
        else if (rows.length) out = `<div class="tab" tabindex="0" role="region" aria-label="${h(name)}"><table>${rows.map((y, n) => { const last = Math.max(...cols.map((x, k) => full(at(y, x)) ? k : -1)), one = n && cols.filter(x => full(at(y, x))).length === 1 && last === 0; return one ? `<tr><td colspan="${cols.length}" class="long">${cell(at(y, cols[0]))}</td></tr>` : `<tr>${cols.map(x => { const c = at(y, x), f = swatch(c), t = n ? 'td' : 'th'; return `<${t}${c?.t === 'n' ? ' class="num"' : ''}${f && n ? ` style="background:#${f};color:${dark(f) ? '#fff' : '#000'}"` : ''}>${cell(c)}</${t}>`; }).join('')}</tr>`; }).join('')}</table></div>`;
      }
      return out + im.map(u => `<div class="tab" tabindex="0" role="region" aria-label="Drawing"><img class="draw" src="${u}" alt="Drawing on the tab ${h(name)}"></div>`).join('');
    }
    el.innerHTML = `<div class="tabs" role="group" aria-label="Tabs">${wb.SheetNames.map((n, i) => `<button data-s="${i}" aria-pressed="${!i}">${h(n)}</button>`).join('')}</div><div class="one"></div>`;
    const show = i => { el.querySelectorAll('[data-s]').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); el.querySelector('.one').innerHTML = table(wb.SheetNames[i]) || '<p>This tab is empty.</p>'; };
    el.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { show(+b.dataset.s); b.scrollIntoView({ block: 'nearest', inline: 'center' }); } }; show(0);
    stop = () => urls.forEach(u => URL.revokeObjectURL(u));
  }
  // ---------- The reading version of a PDF: one long page with normal text, for a phone and a laptop ----------
  const SIZES = [.9, 1, 1.15, 1.3, 1.5];
  async function read(file, el, zoomBar) {
    const d = JSON.parse(await file.text()); if (!el.isConnected) return; let at = 1; try { const k = localStorage.getItem('family-text'); if (SIZES[k]) at = +k; } catch { /* no storage */ }
    el.innerHTML = `${d.toc.length > 2 ? `<label class="jump"><span>Go to</span><select><option value="">Start</option>${d.toc.map(([id, t]) => `<option value="${h(id)}">${h(t)}</option>`).join('')}</select></label>` : ''}<div class="paper"></div>`;
    const host = el.querySelector('.paper'), r = host.attachShadow({ mode: 'open' }), css = document.createElement('style'), t = document.createElement('template'); css.textContent = d.css; t.innerHTML = d.html; r.append(css, t.content); host.style.setProperty('--z', SIZES[at]);
    for (const a of r.querySelectorAll('a')) { a.target = '_blank'; a.rel = 'noopener'; }
    const pick = el.querySelector('select'); if (pick) pick.onchange = () => { const x = pick.value && r.getElementById(pick.value), bar = pick.closest('.jump').offsetHeight, root = el.closest('#filebox'); root.scrollTop = x ? root.scrollTop + x.getBoundingClientRect().top - root.getBoundingClientRect().top - bar - 6 : 0; };
    zoomBar(k => { const n = Math.min(SIZES.length - 1, Math.max(0, at + Math.sign(k))); at = n; host.style.setProperty('--z', SIZES[n]); try { localStorage.setItem('family-text', n); } catch { /* no storage */ } return { first: n === 0, last: n === SIZES.length - 1 }; }, { first: at === 0, last: at === SIZES.length - 1 });
  }
  return { open: (file, el, zoomBar) => { stop(); stop = () => {}; if (/\.json$/i.test(file.name)) return read(file, el, zoomBar); return /\.pdf$/i.test(file.name) ? pdf(file, el, zoomBar) : excel(file, el); }, close: () => { stop(); stop = () => {}; } };
})();
