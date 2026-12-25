// Highlights: sentences worth keeping, from a photo of the page or typed in.
window.LibraryQuotes = c => {
  'use strict';
  const {S, h, ico, bar, clean, words, day, newId, nameOf, byId, toast, save, top, go, back, draw, pages, quotes} = c, $ = s => document.querySelector(s);
  const NEED = 'Highlights need a small database update first. Run library-highlights.sql in Supabase.', MOST = 2000;
  const of = b => quotes().filter(q => q.item === b.id), when = q => { const d = new Date(q.at); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}); };
  let hl = null;                                              // the highlight being made or changed

  // One page of text becomes sentences to tap. A loose "3." or "Dr." stays with what follows.
  function cut(text) {
    const out = [];
    for (const para of String(text || '').split(/\n{2,}/)) {
      const p = para.replace(/\s+/g, ' ').trim(); if (!p) continue; let l;
      try { l = [...new Intl.Segmenter(undefined, {granularity: 'sentence'}).segment(p)].map(x => x.segment); } catch { l = p.match(/[^.!?]+[.!?]+["'”’)\]]*\s*|[^.!?]+$/g) || [p]; }
      const row = []; let held = ''; for (const x of l) { held += x; if (held.trim().length > 6 && !/\b(dr|mr|mrs|ds|prof|st|vs|bijv|nr|no|p)\.\s*$/i.test(held)) { row.push(held.trim()); held = ''; } } if (held.trim()) row.length ? row[row.length - 1] += ' ' + held.trim() : row.push(held.trim());
      row.forEach((t, i) => out.push({t, first: !i, on: false}));
    }
    return out;
  }
  const chosen = () => { let out = '', last = -1; hl.lines.forEach((s, i) => { if (!s.on) return; out += (last < 0 ? '' : i === last + 1 ? ' ' : ' […] ') + s.t; last = i; }); return out; };
  const card = (q, b, withBook) => `<li class="quote"><blockquote>${h(q.text)}</blockquote>${withBook ? `<button class="from" data-a="book" data-id="${h(b.id)}">${h(b.title)}</button>` : ''}${q.note ? `<p class="notes">${h(q.note)}</p>` : ''}<div class="row"><span class="soft">${h([q.page && 'Page ' + q.page, nameOf(q.by), when(q)].filter(Boolean).join(' · '))}</span><span class="acts"><button class="link" data-a="quoteedit" data-id="${h(q.id)}">Edit</button><button class="link" data-a="quotedrop" data-id="${h(q.id)}">Remove</button></span></div></li>`;
  const newest = l => l.slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));

  const section = b => {
    if (S.noQuotes) return `<section id="highlights"><h2 style="margin-bottom:8px">Highlights</h2><p class="soft">${NEED}</p></section>`; const l = newest(of(b));
    return `<section id="highlights"><h2 style="margin-bottom:8px">Highlights</h2>${l.length ? `<ul>${l.map(q => card(q, b)).join('')}</ul>` : '<p>Keep the sentences you want to remember. They come back on the family home page.</p>'}
      <div class="ask" style="margin-top:16px"><label class="btn second">${ico.cam}Photograph a page<input class="hide" id="hlphoto" type="file" accept="image/*" multiple></label><button class="link" data-a="quotenew" data-id="${h(b.id)}">Type it yourself</button></div></section>`;
  };
  // A line on the first screen of the library, once there is something to see.
  const strip = () => { const n = quotes().filter(q => byId(q.item)).length; return n ? `<button class="tofix" data-a="quotes"><span><b>${n}</b> ${n === 1 ? 'highlight' : 'highlights'}</span><span class="soft">Worth remembering</span>${c.I('<path d="M9 4.500 16.500 12 9 19.500"/>')}</button>` : ''; };

  const views = {
    quotes: () => { const l = newest(quotes()).filter(q => byId(q.item)); return bar('Highlights') + `<main class="page">${l.length ? `<ul>${l.map(q => card(q, byId(q.item), true)).join('')}</ul>` : '<p>No highlights yet. Open a book and photograph a page you like.</p>'}</main>`; },
    hl: () => {
      if (!hl) return ''; const b = byId(hl.item); if (!b) return '';
      if (hl.busy) return bar('New highlight') + `<main class="page">${hl.url ? `<img class="leaf" src="${hl.url}" alt="Your photo of the page">` : ''}<p role="status"><b>Reading the page…</b><br><span class="soft">This takes a few seconds.</span></p></main>`;
      return bar(hl.old ? 'Change highlight' : 'New highlight') + `<form class="page" id="hlform" autocomplete="off"><p class="soft">${h(b.title)}</p>${hl.why ? `<p class="warn" role="alert">${h(hl.why)}</p>` : ''}
        ${hl.lines.length ? `<div class="leaftext" role="group" aria-label="Text of the page"><p class="lead"><b>${hl.found ? 'We chose what you marked in the book. Tap a sentence to change that.' : 'Tap the sentences you want to keep.'}</b></p><p>${hl.lines.map((s, i) => `${s.first && i ? '</p><p>' : ''}<span class="sen" role="button" tabindex="0" data-sen="${i}" aria-pressed="${s.on}">${h(s.t)}</span> `).join('')}</p></div>` : ''}
        <label class="f">${hl.lines.length ? 'Your highlight. You can still correct it.' : 'Your highlight'}<textarea id="hl-text" required maxlength="${MOST}" rows="5">${h(hl.text)}</textarea></label>
        <div class="two"><label class="f">Page<input id="hl-page" inputmode="numeric" maxlength="12" value="${h(hl.page)}"></label></div><label class="f">Why it matters (optional)<input id="hl-note" maxlength="500" value="${h(hl.note)}"></label><div class="foot"><button class="btn">Save highlight</button></div></form>`;
    }
  };
  const start = (item, x) => { drop(); hl = {item, lines: [], text: '', page: '', note: '', ...x}; return hl; };
  const drop = () => { if (hl?.url) URL.revokeObjectURL(hl.url); hl = null; };
  async function read(files) {
    const mine = start(top().id, {busy: true, url: URL.createObjectURL(files[0])}); go({v: 'hl'});
    try {
      const got = await S.readPage(await pages(files.slice(0, 3))), marks = got.flatMap(p => p.marked || []).map(words).filter(m => m.length > 8);
      for (const p of got) for (const s of cut(p.text)) { const w = words(s.t); s.page = clean(p.page, 12); s.on = w.length > 8 && marks.some(m => m.includes(w) || w.includes(m)); mine.lines.push(s); }
      mine.found = mine.lines.some(s => s.on); if (!mine.lines.length) mine.why = 'No text could be read. Try again closer and with more light, or type it here.';
    } catch (e) { mine.why = /cannot be read. Try another/.test(e.message) ? 'Reading a page needs the newest photo reader in Supabase. You can type the sentence here for now.' : e.message + ' You can also type the sentence here.'; }
    if (hl !== mine) return; mine.busy = false; URL.revokeObjectURL(mine.url); mine.url = ''; mine.text = chosen(); mine.page = mine.lines.find(s => s.on)?.page || mine.lines[0]?.page || '';
    if (top()?.v === 'hl') { draw(); scrollTo(0, 0); }
  }
  function tap(el) {
    const s = hl?.lines[+el.dataset.sen]; if (!s) return; s.on = !s.on; el.setAttribute('aria-pressed', s.on); const box = $('#hl-text');
    if (!hl.typed) hl.text = chosen(); else hl.text = (s.on ? hl.text + ' ' + s.t : hl.text.replace(s.t, '')).replace(/ {2,}/g, ' ').trim(); // what you corrected by hand stays
    box.value = hl.text; if (!hl.paged) { hl.page = hl.lines.find(x => x.on)?.page || hl.page; $('#hl-page').value = hl.page; }
  }
  const acts = {
    quotes: () => go({v: 'quotes'}),
    quotenew: d => { start(d.id, {}); go({v: 'hl'}); $('#hl-text').focus(); },
    quoteedit: d => { const q = quotes().find(x => x.id === d.id); if (!q) return; start(q.item, {old: q.id, text: q.text, page: q.page, note: q.note, typed: true, paged: true}); go({v: 'hl'}); },
    quotedrop: async d => { if (await save(() => S.hideQuote(d.id, true))) toast('Highlight removed', 'Undo', () => save(() => S.hideQuote(d.id, false))); }
  };
  async function submit(id) {
    if (id !== 'hlform' || !hl) return; const mine = hl, text = mine.text.trim(); if (!text) { toast('Choose a sentence first, or type one.'); return; }
    if (text.length > MOST) { toast('This is too long for one highlight. Leave out a few sentences.'); return; }
    const b = $('#hlform .foot .btn'); b.disabled = true; const x = {id: mine.old || (mine.key ||= newId()), item: mine.item, text, page: clean(mine.page, 12), note: clean(mine.note, 500)};
    if (await save(() => mine.old ? S.changeQuote(x) : S.addQuote(x))) { if (hl === mine) drop(); if (top()?.v === 'hl') { back(); $('#highlights')?.scrollIntoView({block: 'start'}); } toast('Highlight saved'); } else b.disabled = false;
  }
  document.addEventListener('change', e => { if (e.target.id === 'hlphoto' && e.target.files.length) read([...e.target.files]); });
  document.addEventListener('input', e => { if (!hl) return; const t = e.target; if (t.id === 'hl-text') { hl.text = t.value; hl.typed = true; } else if (t.id === 'hl-page') { hl.page = t.value; hl.paged = true; } else if (t.id === 'hl-note') hl.note = t.value; });
  document.addEventListener('click', e => { const el = e.target.closest('[data-sen]'); if (el) tap(el); });
  document.addEventListener('keydown', e => { const el = e.target.closest?.('[data-sen]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tap(el); } });
  return {section, strip, views, acts, submit, drop, of, live: ['quotes'], NEED};
};
