'use strict';
// Files on the family home page: the orders and manuals of the home plans, and a live shopping list per room.
// The files stand locked in files/, the key comes from house_files. What is bought or at home comes from house_list().
window.HomeFiles = ({ sb, h, I, ICO, before }) => {
  const $ = s => document.querySelector(s), HERE = '/family-recipes/files/';
  const KIND = { xlsx: ['Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], pdf: ['PDF', 'application/pdf'] }, ext = n => String(n).split('.').pop().toLowerCase();
  const ROOMS = { attic: 'Attic', closet: 'Main bedroom and closet', kitchen: 'Kitchen and living room', office: 'Office', guest: 'Guest suite' };
  const weigh = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1000)) + ' kB', bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const eur = n => '€' + (Number.isInteger(n) ? n.toLocaleString('en') : n.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })), span = (a, b) => a === b ? eur(a) : a ? eur(a) + '–' + b.toLocaleString('en') : 'up to ' + eur(b);
  const about = (a, b) => { const r = n => n < 100 ? Math.round(n) : Math.round(n / 10) * 10; return span(r(a), r(b)); };
  const unlocked = new Map(); let papers = [], list = null, state = new Map(), room = null, where = null, tab = 'buy', kept = 0;

  // ---------- fetching ----------
  async function unlock(f) {
    if (unlocked.has(f.path)) return unlocked.get(f.path);
    const r = await fetch(HERE + f.path); if (!r.ok) throw new Error('file ' + r.status);
    const b = new Uint8Array(await r.arrayBuffer()), key = await crypto.subtle.importKey('raw', bytes(f.key), 'AES-GCM', false, ['decrypt']);
    const out = new File([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))], f.name, { type: KIND[ext(f.name)]?.[1] || 'application/octet-stream' });
    unlocked.set(f.path, out); return out;
  }
  async function load() {
    const [a, b] = await Promise.all([sb.from('house_files').select('*').order('sort').order('id'), sb.rpc('house_list')]);
    if (a.error) throw a.error; papers = a.data; const f = papers.find(x => x.id === 'lists'); list = null;
    if (f && !b.error) { state = new Map(b.data.map(x => [x.id, x])); list = JSON.parse(await (await unlock(f)).text()); }
  }
  const has = x => { const s = state.get(x.id); return !!(s && (s.got || s.home)); }, mine = r => (list || []).filter(x => x.rooms.includes(r));
  const money = xs => [xs.reduce((s, x) => s + x.lo, 0), xs.reduce((s, x) => s + x.hi, 0)];

  // ---------- the pages ----------
  const box = inner => { const el = $('#filebox > div'); el.innerHTML = `<button class="tap" id="fileback" aria-label="Back">${ICO.back}</button>` + inner; $('#fileback').onclick = back; };
  // Each page has its own address, so the back button of the browser or phone does the same as the arrow.
  function back() { if (history.state?.files) return history.back(); if (where) { history.replaceState(null, '', '#files'); return show(''); } history.replaceState(null, '', location.pathname + location.search); shut(); }
  function go(to) { kept = $('#filebox').scrollTop; history.pushState({ files: 1 }, '', '#files/' + to); show(to); }
  function shut() { if (!$('#filebox')) return; window.FileView?.close(); $('#filebox').remove(); room = where = null; kept = 0; document.documentElement.style.overflow = ''; }
  async function show(r) {
    const open = $('#filebox'); if (open && r === where) return; where = r; room = ROOMS[r] ? r : ''; window.FileView?.close();
    if (!open) {
      before(); document.querySelector('family-apps')?.shadowRoot.querySelector('button').click();
      document.body.insertAdjacentHTML('beforeend', '<div id="filebox" role="dialog" aria-modal="true" aria-label="Files"><div></div></div>'); document.documentElement.style.overflow = 'hidden';
      box('<h2>Files</h2><p role="status">Loading…</p>'); $('#fileback').focus({ preventScroll: true });
      try { await load(); } catch (e) {
        console.error(e); if (!$('#filebox')) return; box('<h2>Files</h2><p class="warn" role="alert">The files could not be loaded. Check your connection.</p><button class="btn" style="margin-top:18px">Try again</button>');
        $('#filebox .btn').onclick = () => { const x = where; shut(); show(x); }; return;
      }
      if (!$('#filebox')) return;
    }
    const f = where.startsWith('view/') && papers.find(x => x.id === where.slice(5)); $('#filebox').classList.toggle('wide', !!f);
    if (f) drawFile(f); else draw(); $('#filebox').scrollTop = where ? 0 : kept;
  }
  function draw() { room && list && ROOMS[room] ? drawList() : drawFiles(); }
  function drawFiles() {
    const fs = papers.filter(f => f.id !== 'lists'), names = [...new Set([...fs.map(f => f.room)])], key = n => Object.keys(ROOMS).find(k => ROOMS[k] === n);
    const listRow = r => { const xs = mine(r).filter(x => x.kind === 'buy'), n = xs.filter(has).length, left = xs.filter(x => !has(x) && !x.opt), all = !left.length; return xs.length ? `<li><button class="frow" data-list="${r}"><i class="kind list" aria-hidden="true">List</i><span><b>Shopping list and tools</b><small class="soft">${n} of ${xs.length} bought${all ? '' : ', about ' + about(...money(left)) + ' to go'}</small></span>${ICO.go}</button></li>` : ''; };
    box(`<h2>Files</h2>${names.length ? names.map(n => `<h3>${h(n)}</h3><ul>${key(n) ? listRow(key(n)) : ''}${fs.filter(f => f.room === n).map(f => `<li class="fline"><button class="frow" data-view="${h(f.id)}"><i class="kind ${ext(f.name)}" aria-hidden="true">${KIND[ext(f.name)]?.[0] || 'File'}</i><span><b>${h(f.name.replace(/\.[a-z]+$/i, ''))}</b><small class="soft">${h([f.about, weigh(f.size)].filter(Boolean).join(', '))}</small></span></button><button class="dl" data-file="${h(f.id)}" aria-label="Download ${h(f.name)}">${I('M12 4v11M7 10.500l5 5 5-5M5 20h14')}</button><small class="note" role="status"></small></li>`).join('')}</ul>`).join('') : '<p>There are no files for you yet.</p>'}`);
  }
  async function drawFile(f) {
    const isPdf = ext(f.name) === 'pdf';
    box(`<div class="vhead"><div><h2>${h(f.name.replace(/\.[a-z]+$/i, ''))}</h2><p class="soft">${h(f.room)}, ${KIND[ext(f.name)]?.[0] || 'file'}</p></div><div class="vact">${isPdf ? `<button data-zoom="-0.5" aria-label="Smaller">${f.read ? 'A−' : '−'}</button><button data-zoom="0.5" aria-label="Larger">${f.read ? 'A+' : '+'}</button>` : ''}<button data-file="${h(f.id)}">Download${isPdf ? ' PDF' : ''}</button></div></div><p class="note" id="vnote" role="status">Opening…</p><div id="view"></div>`);
    const el = $('#view'), note = $('#vnote');
    try {
      const file = await unlock(f.read ? { ...f.read, name: f.name + '.json' } : f); if (!window.FileView) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/family-recipes/home/view.js?v=5847a0a5'; s.onload = ok; s.onerror = () => no(new Error('view.js')); document.head.append(s); });
      if (!el.isConnected) return; await window.FileView.open(file, el, (zoom, now) => { const bs = [...document.querySelectorAll('#filebox [data-zoom]')], set = z => { bs[0].disabled = z.first; bs[1].disabled = z.last; }; set(now); bs.forEach(b => { b.onclick = () => set(zoom(+b.dataset.zoom)); }); }); note.textContent = '';
    } catch (x) { console.error(x); if (el.isConnected) note.textContent = 'This file could not be shown here. Use Download to open it.'; }
  }
  const price = x => x.kind === 'tool' && !x.hi ? '' : x.n === 0 ? 'or ' + eur(x.unit) : x.hi ? span(x.lo, x.hi) : '';
  function itemHtml(x) {
    const s = state.get(x.id), at = !!s?.home && !s?.got, on = has(x);
    return `<li class="${on ? 'is-got' : 'is-buy'}"><div class="item"><button class="tick" role="checkbox" aria-checked="${on}" aria-label="${h(x.name)}" data-tick="${h(x.id)}"${at ? ' disabled' : ''}><i>${I('M5 12.500l4.500 4.500L19 7.500')}</i></button><img class="pic" src="${HERE}pic/${h(x.pic)}.jpg" alt="" loading="lazy"><div><b>${h(x.name)}</b>${x.detail ? `<small class="soft">${h(x.detail)}</small>` : ''}${at ? '<small class="home">At home, in Our Library</small>' : ''}${x.url ? `<a href="${h(x.url)}" target="_blank" rel="noopener">${h(x.shop || 'Shop')}</a>` : x.shop ? `<small class="soft">${h(x.shop)}</small>` : ''}<small class="note warn" role="status"></small></div><div class="eur">${price(x)}${x.n > 1 && x.unit ? `<small class="soft">${x.n} × ${eur(x.unit)}</small>` : ''}</div></div></li>`;
  }
  const sums = () => {
    const xs = mine(room).filter(x => x.kind === 'buy'), left = xs.filter(x => !has(x)), opts = [...new Set(left.map(x => x.opt || ''))].filter(Boolean), ts = mine(room).filter(x => x.kind === 'tool' && !has(x)), tm = money(ts);
    return `<b>${left.some(x => !x.opt) ? 'About ' + about(...money(left.filter(x => !x.opt))) + ' to go' : 'All bought'}</b><span class="soft">${xs.length - left.length} of ${xs.length} bought</span>${opts.map(o => `<span class="soft">${about(...money(left.filter(x => x.opt === o)))} more ${/^(if|only)/.test(o) ? h(o) : 'for ' + h(o)}</span>`).join('')}${ts.length ? `<span class="soft">${ts.length} ${ts.length === 1 ? 'tool' : 'tools'} to find or buy${tm[1] ? ', at least ' + about(...tm) : ''}</span>` : ''}`;
  };
  const counts = () => { const xs = mine(room), n = xs.filter(has).length; return [xs.length - n, n]; };
  function drawList() {
    const xs = mine(room), jobs = [...new Set(xs.map(x => x.job))], [a, b] = counts();
    box(`<h2>${h(ROOMS[room])}</h2><p>Shopping list and tools</p><div class="sum" role="status">${sums()}</div>
      <div class="fbar" role="group" aria-label="Show"><button data-tab-to="buy" aria-pressed="${tab === 'buy'}">Still needed (<span>${a}</span>)</button><button data-tab-to="got" aria-pressed="${tab === 'got'}">We have it (<span>${b}</span>)</button></div>
      <div id="rows" data-tab="${tab}">${jobs.map(j => { const ys = xs.filter(x => x.job === j), all = ys.every(has), none = !ys.some(has), o = ys[0].opt; return `<section class="${all ? 'is-got' : none ? 'is-buy' : ''}"><h3>${h(j)}</h3>${o && /^(if|only)/.test(o) ? `<p class="soft" style="margin-bottom:8px">${h(o[0].toUpperCase() + o.slice(1))}</p>` : ''}<ul>${ys.map(itemHtml).join('')}</ul></section>`; }).join('')}<p id="none"></p></div>
      <div class="saves"><button data-save="xlsx">Save as Excel</button><button data-save="pdf">Print or save as PDF</button></div><p class="soft" id="saved" role="status"></p><p class="soft" style="margin-top:14px">Prices are from December 2026 and can change. Many are estimates.</p>`); none();
  }
  const none = () => { const [a, b] = counts(), el = $('#none'); if (el) el.textContent = tab === 'buy' && !a ? 'You have everything for this room.' : tab === 'got' && !b ? 'Nothing here yet. Tick what you have bought.' : ''; };

  // ---------- ticking ----------
  async function tick(b) {
    const x = list.find(y => y.id === b.dataset.tick), yes = b.getAttribute('aria-checked') !== 'true', say = b.closest('.item').querySelector('.note'); if (!x) return;
    b.disabled = true; b.setAttribute('aria-checked', yes); say.textContent = '';
    let r; try { r = await sb.rpc('house_got', { item: x.id, label: x.name, yes }); } catch (e) { r = { error: e }; }
    if (r.error) { console.error(r.error); b.disabled = false; b.setAttribute('aria-checked', !yes); say.textContent = 'Not saved. Check your connection and try again.'; return; }
    state.set(x.id, { ...state.get(x.id), id: x.id, got: yes, home: false }); b.disabled = false; // it stays in place until you change the view, so a wrong tap is easy to undo
    if (!$('#filebox .sum')) return; $('#filebox .sum').innerHTML = sums(); const [p, q] = counts(); $('[data-tab-to=buy] span').textContent = p; $('[data-tab-to=got] span').textContent = q;
  }

  // ---------- saving ----------
  const save = file => { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  async function hand(get, say) {
    say.textContent = 'Getting the file…';
    try {
      const file = await get(), touch = matchMedia('(pointer: coarse)').matches; say.textContent = '';
      if (touch && navigator.canShare?.({ files: [file] })) { // on a phone: open, print, send or keep it
        try { await navigator.share({ files: [file] }); } catch (x) { if (x.name === 'NotAllowedError') say.textContent = 'Ready. Tap once more to open it.'; else if (x.name !== 'AbortError') save(file); }
      } else { save(file); say.textContent = 'Saved in your downloads.'; }
    } catch (x) { console.error(x); say.textContent = 'This did not work. Check your connection and try again.'; }
  }
  // A small Excel file, made here so it always shows today's state. A zip without compression.
  function sheet(rows, widths, name) {
    const e = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''), col = i => String.fromCharCode(65 + i), t = new TextEncoder(), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', links = [];
    const cell = (v, i, r) => { const ref = col(i) + (r + 1), st = r === 0 ? 1 : v?.bold ? 3 : v?.eur ? 2 : v?.url ? 4 : 0, z = v && typeof v === 'object' ? v.v : v; if (v?.url) links.push([ref, v.url]); if (z === '' || z == null) return ''; if (v?.f) return `<c r="${ref}" s="${st}"><f>${e(v.f)}</f><v>${z}</v></c>`; return typeof z === 'number' ? `<c r="${ref}" s="${st}"><v>${z}</v></c>` : `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${e(z)}</t></is></c>`; };
    const data = rows.map((r, n) => `<row r="${n + 1}">${r.map((v, i) => cell(v, i, n)).join('')}</row>`).join(''), P = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const font = x => `<font>${x}<name val="Arial"/></font>`;
    const parts = { '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${P}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${P}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${P}styles+xml"/></Types>`,
      '_rels/.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="Shopping list" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': `<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;€&quot;#,##0.00"/></numFmts><fonts count="4">${font('<sz val="10"/>')}${font('<b/><sz val="10"/><color rgb="FFFFFFFF"/>')}${font('<b/><sz val="10"/>')}${font('<u/><sz val="10"/><color rgb="FF0563C1"/>')}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF3B2A4A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="2" numFmtId="164" applyFont="1" applyNumberFormat="1"/><xf fontId="3" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      'xl/worksheets/sheet1.xml': '', 'xl/worksheets/_rels/sheet1.xml.rels': '' };
    parts['xl/worksheets/sheet1.xml'] = `<worksheet xmlns="${M}" xmlns:r="${R}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData>${links.length ? `<hyperlinks>${links.map(([r], i) => `<hyperlink ref="${r}" r:id="rId${i + 1}"/>`).join('')}</hyperlinks>` : ''}<pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
    parts['xl/worksheets/_rels/sheet1.xml.rels'] = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links.map(([, u], i) => `<Relationship Id="rId${i + 1}" Type="${R}/hyperlink" Target="${e(u)}" TargetMode="External"/>`).join('')}</Relationships>`;
    const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; }, out = [], dir = []; let at = 0;
    const head = (sig, tail, f) => { const v = new DataView(new ArrayBuffer(sig === 0x02014b50 ? 46 : 30)); v.setUint32(0, sig, true); let o = 4; if (sig === 0x02014b50) { v.setUint16(4, 20, true); o = 6; } v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x5c21, true); v.setUint32(o + 10, f.c, true); v.setUint32(o + 14, f.b.length, true); v.setUint32(o + 18, f.b.length, true); v.setUint16(o + 22, f.n.length, true); if (tail != null) v.setUint32(42, tail, true); return new Uint8Array(v.buffer); };
    for (const [n, x] of Object.entries(parts)) { const f = { n: t.encode(n), b: t.encode(X + x) }; f.c = crc(f.b); out.push(head(0x04034b50, null, f), f.n, f.b); dir.push(head(0x02014b50, at, f), f.n); at += 30 + f.n.length + f.b.length; }
    const size = dir.reduce((s, x) => s + x.length, 0), v = new DataView(new ArrayBuffer(22)), k = Object.keys(parts).length; v.setUint32(0, 0x06054b50, true); v.setUint16(8, k, true); v.setUint16(10, k, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
    return new File([...out, ...dir, new Uint8Array(v.buffer)], name, { type: KIND.xlsx[1] });
  }
  function excel() {
    const xs = mine(room), rows = [['Job', 'Item', 'Detail', 'Number', 'Price of one', 'From', 'To', 'Shop', 'Status', 'Only for']];
    for (const x of xs) rows.push([x.job, x.name, x.detail, x.n ?? '', x.unit ? { v: x.unit, eur: 1 } : '', x.hi ? { v: x.lo, eur: 1 } : '', x.hi ? { v: x.hi, eur: 1 } : '', x.url ? { v: x.shop || 'Shop', url: x.url } : x.shop || '', has(x) ? state.get(x.id)?.got ? 'Bought' : 'At home' : 'Still needed', x.opt || '']);
    const end = rows.length, open = xs.filter(x => !has(x) && !x.opt), m = money(open), f = c => `SUMIFS(${c}2:${c}${end},I2:I${end},"Still needed",J2:J${end},"")`;
    rows.push([], ['', { v: 'Still to pay, without the choices in the last column', bold: 1 }, '', '', '', { v: +m[0].toFixed(2), bold: 1, f: f('F') }, { v: +m[1].toFixed(2), bold: 1, f: f('G') }]);
    return sheet(rows, [30, 46, 40, 9, 12, 12, 12, 26, 13, 34], ROOMS[room] + ' shopping list.xlsx');
  }

  document.addEventListener('click', async e => {
    const b = e.target.closest('#filebox [data-file],#filebox [data-list],#filebox [data-view],#filebox [data-tick],#filebox [data-tab-to],#filebox [data-save]'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.list) { tab = 'buy'; return go(d.list); }
    if (d.view) return go('view/' + d.view);
    if (d.tick) return tick(b);
    if (d.tabTo) { tab = d.tabTo; const y = $('#filebox').scrollTop; drawList(); $('#filebox').scrollTop = Math.min(y, $('.fbar').offsetTop); return; }
    if (d.save === 'pdf') { const t = document.title; document.title = ROOMS[room] + ' shopping list'; for (const i of document.querySelectorAll('#filebox img')) i.loading = 'eager'; print(); document.title = t; return; }
    b.disabled = true;
    if (d.save) await hand(async () => excel(), $('#saved')); else { const f = papers.find(x => x.id === d.file); await hand(() => unlock(f), b.closest('li')?.querySelector('.note') || $('#vnote')); }
    b.disabled = false;
  });
  return { show, shut };
};
