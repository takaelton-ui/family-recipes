// The museum: old things we keep, with their year and their story. They are stored with the tools (photos and places), as kind "museum".
window.LibraryMuseum = c => {
  'use strict';
  const {S, h, ico, I, bar, clean, words, day, today, newId, toast, save, top, go, back, draw, TL} = c, $ = s => document.querySelector(s), T = S.tool, list = v => Array.isArray(v) ? v : [];
  const all = () => (c.tools()?.items || []).filter(x => x.kind === 'museum'), piece = id => all().find(x => x.id === id), story = x => x.story && typeof x.story === 'object' ? x.story : {};
  const year = x => +(/\d{4}/.exec(story(x).year || '') || [0])[0], shot = x => T.link(list(x.photos)[0] || ''), place = x => TL.path(list(x.stock)[0]?.p || '');
  const NONE = I('<path d="M4 20h16M5 20V10M9.500 20V10M14.500 20V10M19 20V10M3 10h18L12 4z"/>'), safe = u => /^https:\/\/[^\s"<>]+$/.test(u || '');
  const pic = (x, big) => shot(x) ? `<img src="${h(shot(x))}" alt="${big ? 'Photo of ' + h(x.name) : ''}"${big ? '' : ' loading="lazy"'}>` : `<span class="mnone">${NONE}<span>No photo yet</span></span>`;
  const count = () => { const l = all(), y = l.map(year).filter(Boolean); return `${l.length} ${l.length === 1 ? 'piece' : 'pieces'}${y.length > 1 ? `, from ${Math.min(...y)} to ${Math.max(...y)}` : ''}`; };

  function results(q) {
    const w = words(q).split(' ').filter(Boolean), l = all().filter(x => { const s = story(x); return w.every(k => words([x.name, s.year, s.maker, s.what, s.about, list(s.facts).join(' '), x.note, place(x)].join(' ')).includes(k)); }).sort((a, b) => (year(a) || 9999) - (year(b) || 9999) || a.name.localeCompare(b.name));
    if (!l.length) return w.length ? '<p class="soft">Nothing in the museum matches.</p>' : `<div class="empty"><h2>Open the museum</h2><p>Give old things a place here, with a photo, their year and your own memory.</p><button class="btn" data-a="museumadd">${ico.plus}Add the first piece</button></div>`;
    return `<div class="mhall">${l.map(x => { const s = story(x); return `<button class="mpiece" data-a="museum" data-id="${h(x.id)}"><span class="mframe">${pic(x)}</span><span class="mcard"><span class="myear">${h(s.year || 'Year not known')}</span><b>${h(x.name)}</b>${s.what ? `<span class="soft">${h(s.what)}</span>` : ''}</span></button>`; }).join('')}</div>`;
  }

  function view(t) {
    const x = piece(t.id); if (!x) return bar('Museum') + '<main class="page"><p>This is no longer in the museum.</p></main>'; const s = story(x), from = list(s.from).filter(f => safe(f?.[1])), where = place(x), ph = list(x.photos).filter(T.link);
    return bar('Museum', `<button class="link" data-a="museumedit" data-id="${h(x.id)}" style="padding:0 10px">Edit</button>`) + `<main class="page mroom"><div class="mbig">${pic(x, true)}</div>
    <div class="mlabel"><p class="myear">${h(s.year || 'Year not known')}</p><h1>${h(x.name)}</h1><p class="soft">${h([s.what, s.maker].filter(Boolean).join(', '))}</p></div>
    ${s.about ? `<p class="mabout">${h(s.about)}</p>` : ''}
    ${list(s.facts).length ? `<section><h2>Look closer</h2><ul class="mfacts">${s.facts.map(f => `<li>${h(f)}</li>`).join('')}</ul></section>` : ''}
    <section><h2>Our memory</h2>${x.note ? `<p class="notes">${h(x.note)}</p><button class="link" data-a="museumedit" data-id="${h(x.id)}">Change it</button>` : `<p class="soft">Whose was it, and what do you remember about it?</p><button class="btn second" data-a="museumedit" data-id="${h(x.id)}">Write our memory</button>`}</section>
    ${s.check ? `<div class="tip still"><span><b>To check</b><span>${h(s.check)}</span></span></div>` : ''}
    <section><h2>Photos</h2><div class="tshots">${ph.map((p, i) => `<figure><img src="${h(T.link(p))}" alt="Photo ${i + 1} of ${h(x.name)}" loading="lazy"><button class="link" data-a="toolshotdrop" data-id="${h(x.id)}" data-p="${h(p)}">Remove</button></figure>`).join('')}<label class="addshot">${ico.cam}<span>Add a photo</span><input type="file" accept="image/*" multiple data-tshot="items" data-id="${h(x.id)}"></label></div><p id="tshotsay" class="soft" role="status"></p></section>
    <section><h2>Where it is</h2><label class="f mplace">Place${TL.pickPlace('mu-place', TL.place(list(x.stock)[0]?.p) ? x.stock[0].p : '').replace('<select ', `<select data-muplace="${h(x.id)}" data-was="${h(list(x.stock)[0]?.p || '')}" `)}</label></section>
    ${window.FamilyApps?.label && FamilyApps.may('labels') ? `<a class="btn second" style="text-decoration:none" href="${h(FamilyApps.label([{a: x.name, b: s.year || '', place: where, qr: location.origin + location.pathname + '?tool=' + x.id}]))}">Print a label with a QR code</a>` : ''}
    ${from.length ? `<p class="soft">Facts from ${from.map(f => `<a href="${h(f[1])}" target="_blank" rel="noopener noreferrer">${h(f[0])}</a>`).join(', ')}</p>` : ''}
    <button class="btn plain" data-a="museumdrop" data-id="${h(x.id)}">Remove from the museum</button></main>`;
  }

  let ed = null, file = null;
  const field = (k, t, more = '') => `<label class="f">${t}<input data-mu="${k}" autocomplete="off" value="${h(ed[k])}" ${more}></label>`;
  const area = (k, t, max, hint = '') => `<label class="f">${t}<textarea data-mu="${k}" maxlength="${max}" rows="4" placeholder="${hint}">${h(ed[k])}</textarea></label>`;
  function form() {
    if (!ed) return bar('Museum') + '<main class="page"><p>Go back and open a piece first.</p></main>';
    return bar(ed.id ? 'Edit' : 'Add to the museum') + `<main class="page"><form id="museumform" class="tform">${field('name', 'What is it called', 'required maxlength="120" placeholder="Nokia 3310"')}
    ${ed.id ? '' : `<label class="f">Photo<input type="file" id="mufile" accept="image/*"></label>`}
    ${field('year', 'Year (optional)', 'maxlength="40" placeholder="2000, or about 1995"')}${field('what', 'What is it (optional)', 'maxlength="80" placeholder="Mobile phone"')}${field('maker', 'Made by (optional)', 'maxlength="80"')}
    ${area('note', 'Our memory (optional)', 1000, 'Whose was it, and what do you remember?')}${area('about', 'Its story (optional)', 1500)}${area('facts', 'Look closer, one fact on each line (optional)', 1500)}
    <label class="f">Where is it${TL.pickPlace('mu-p', ed.p).replace('<select ', `<select data-mu="p" data-was="${h(ed.p)}" `)}</label><div class="foot"><button class="btn">Save</button></div></form></main>`;
  }
  const open = x => { const s = x ? story(x) : {}; file = null; ed = {id: x?.id || '', name: x?.name || '', year: s.year || '', what: s.what || '', maker: s.maker || '', about: s.about || '', facts: list(s.facts).join('\n'), note: x?.note || '', p: list(x?.stock)[0]?.p || ''}; go({v: 'museumedit'}); };
  async function submit(id, f) {
    if (id !== 'museumform' || !ed) return; const name = clean(ed.name, 120); if (!name) return; const b = f.querySelector('.foot .btn'); b.disabled = true; const x = piece(ed.id), iid = ed.id || newId();
    const row = {name, note: ed.note.trim().slice(0, 1000), stock: [{p: ed.p, n: 1}], story: {...(x ? story(x) : {}), year: clean(ed.year, 40), what: clean(ed.what, 80), maker: clean(ed.maker, 80), about: ed.about.trim().slice(0, 1500), facts: ed.facts.split('\n').map(z => clean(z, 300)).filter(Boolean).slice(0, 10)}};
    const ok = await save(async () => { if (x) return T.change('items', iid, row); const photos = file ? [await T.photo(file)] : []; await T.add('items', [{id: iid, kind: 'museum', counted: today(), photos, ...row}]); });
    if (!ok) { b.disabled = false; return; } const fresh = !ed.id; ed = null; file = null; back(); if (fresh) go({v: 'museum', id: iid}); toast(fresh ? 'Added to the museum' : 'Saved');
  }
  document.addEventListener('input', e => { const k = e.target.dataset?.mu; if (k && ed && !(k === 'p' && e.target.value === '+')) ed[k] = e.target.value; });
  document.addEventListener('change', async e => {
    const t = e.target, x = piece(t.dataset?.muplace); if (t.id === 'mufile') file = t.files[0] || null; if (t.value === '+') return; // the small form for a new place comes from the tools
    if (t.dataset?.mu === 'p' && ed) ed.p = t.value;
    if (x) { const old = x.stock, p = t.value; if (await save(() => T.change('items', x.id, {stock: [{p, n: 1}]}))) toast(p ? `It is in ${TL.path(p)}` : 'Place removed', 'Undo', () => save(() => T.change('items', x.id, {stock: old}))); else t.value = list(old)[0]?.p || ''; }
  });
  const acts = {
    museum: d => go({v: 'museum', id: d.id}), museumadd: () => open(null), museumedit: d => open(piece(d.id)),
    museumdrop: async d => { if (await save(() => T.hide('items', d.id, true))) { back(); toast('Removed from the museum', 'Undo', () => save(() => T.hide('items', d.id, false))); } }
  };
  return {results, count, views: {museum: view, museumedit: form}, live: ['museum'], acts, submit, has: piece, leave: v => { if (v === 'museumedit') { ed = null; file = null; } }};
};
