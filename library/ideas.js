// Key ideas: a study book in five to eight short points, written from photos of its own pages and checked by us.
window.LibraryIdeas = c => {
  'use strict';
  const {S, h, ico, I, bar, clean, today, newId, byId, toast, save, top, go, back, draw, pages} = c, $ = s => document.querySelector(s);
  const NEED = 'Key ideas need a small database update first. Run library-key-ideas.sql in Supabase.', SHOTS = 8, MOST = 16;
  const say = (v, n) => String(v ?? '').replace(/[ \t]+/g, ' ').trim().slice(0, n);
  const tidy = l => l.map(x => ({id: x.id || newId().slice(0, 8), t: clean(x.t, 160), d: say(x.d, 700), p: clean(x.p, 12), at: /^\d{4}-\d\d-\d\d$/.test(x.at || '') ? x.at : today(), ...(x.ai ? {ai: true} : {})})).filter(x => x.t || x.d).slice(0, MOST);
  let tray = {id: '', shots: [], why: ''}, job = null, ed = null;   // photos waiting, the reading that is running, the list being checked
  const empty = id => { for (const x of tray.shots) URL.revokeObjectURL(x.url); tray = {id, shots: [], why: ''}; };

  const section = b => {
    const l = b.ideas || [], head = '<section id="ideas"><h2 style="margin-bottom:8px">Key ideas</h2>'; if (S.noIdeas) return head + `<p class="soft">${NEED}</p></section>`;
    return head + (l.length ? `<ol class="ideas">${l.map(x => `<li><div><h3>${h(x.t || x.d)}</h3>${x.t && x.d ? `<p>${h(x.d)}</p>` : ''}${x.p ? `<p class="soft">Page ${h(x.p)}</p>` : ''}</div></li>`).join('')}</ol>${l.some(x => x.ai) ? '<p class="soft">Written by Google AI from your photos of the book, and checked by you.</p>' : ''}` : '<p>The heart of this book in a few short points, made from photos of its own pages.</p>')
      + `<div class="ask" style="margin-top:16px"><button class="btn second" data-a="ideashots" data-id="${h(b.id)}">${ico.cam}${l.length ? 'Add from more pages' : 'Photograph pages'}</button><button class="link" data-a="ideasedit" data-id="${h(b.id)}">${l.length ? 'Change the key ideas' : 'Write them yourself'}</button></div></section>`;
  };
  const views = {
    ideashots: () => {
      const b = byId(tray.id), n = tray.shots.length; if (!b) return '';
      if (job) return bar('Key ideas') + `<main class="page"><div class="shotrow2">${tray.shots.map(x => `<img src="${h(x.url)}" alt="">`).join('')}</div><p role="status"><b>Reading ${n === 1 ? 'the page' : `${n} pages`} and writing the key ideas…</b><br><span class="soft">This can take up to a minute.</span></p><button class="link" data-a="ideastop">Stop</button></main>`;
      return bar('Key ideas') + `<main class="page tray"><h2>${h(b.title)}</h2>${tray.why ? `<p class="warn" role="alert">${h(tray.why)}</p>` : ''}<p>Best are chapter summaries, the introduction or the conclusion. The contents page helps too, but is not enough alone.</p><p class="soft" role="status">${n} of ${SHOTS} photos</p>
        <ul class="shotgrid">${tray.shots.map((x, i) => `<li><img src="${h(x.url)}" alt="Page photo ${i + 1}"><button class="icon out" data-a="ideadrop" data-i="${i}" aria-label="Remove photo ${i + 1}">${I('<path d="M6 6l12 12M18 6 6 18"/>')}</button></li>`).join('')}${n < SHOTS ? `<li><label class="addshot">${ico.cam}<b>${n ? 'Add another page' : 'Take or choose photos'}</b><span class="soft">${n ? 'Two pages in one photo is fine' : 'Fill the photo with the page'}</span><input id="ideaphotos" type="file" accept="image/*" multiple></label></li>` : ''}</ul>
        <div class="foot"><button class="btn" data-a="ideasread"${n ? '' : ' disabled'}>${n ? 'Write the key ideas' : 'Add a photo first'}</button></div>${tray.why ? `<button class="link" data-a="ideasedit" data-id="${h(b.id)}">Write them yourself</button>` : ''}</main>`;
    },
    ideasedit: () => {
      if (!ed) return ''; const b = byId(ed.id); if (!b) return '';
      return bar('Check the key ideas') + `<form class="page" id="ideasform" autocomplete="off"><h2>${h(b.title)}</h2>${ed.fresh ? `<p>${ed.fresh === 1 ? 'One idea was' : `${ed.fresh} ideas were`} written from your photos. Compare them with the book and change what is not right.</p>` : ''}
        ${ed.list.map((x, i) => `<fieldset class="idea"><legend>${i + 1}</legend><label class="f">Idea<textarea rows="2" maxlength="160" data-idea="t" data-i="${i}">${h(x.t)}</textarea></label><label class="f">What it means<textarea rows="4" maxlength="700" data-idea="d" data-i="${i}">${h(x.d)}</textarea></label><div class="row"><label class="pg">Page<input inputmode="numeric" maxlength="12" value="${h(x.p)}" data-idea="p" data-i="${i}"></label><button type="button" class="link" data-a="ideaout" data-i="${i}">Remove</button></div></fieldset>`).join('')}
        ${ed.list.length < MOST ? `<button type="button" class="btn second" data-a="ideanew">${ico.plus}Add one yourself</button>` : ''}<div class="foot"><button class="btn">Save key ideas</button></div></form>`;
    }
  };
  const edit = (id, more = []) => { const b = byId(id); ed = {id, list: [...(b.ideas || []), ...more].slice(0, MOST).map(x => ({t: '', d: '', p: '', ...x})), fresh: more.length}; if (!ed.list.length) ed.list.push({t: '', d: '', p: ''}); };
  const paint = () => { const y = scrollY; draw(); scrollTo(0, y); };
  async function read() {
    const id = tray.id, mine = job = {}; tray.why = ''; draw(); scrollTo(0, 0); let got = [], why = '';
    try { got = tidy((await S.writeIdeas(await pages(tray.shots.map(x => x.file)), byId(id).title)).map(x => ({t: x.idea, d: x.meaning, p: x.page, ai: true}))); if (!got.length) why = 'These pages do not explain enough to write key ideas from. Add a chapter summary, the introduction or the conclusion.'; }
    catch (e) { why = /cannot be read. Try another/.test(e.message) ? 'This needs the newest photo reader in Supabase. Your photos are still here.' : e.message + ' Your photos are still here.'; }
    if (job !== mine) return; job = null; const here = top()?.v === 'ideashots' && tray.id === id;
    if (why) { tray.why = why; if (here) { draw(); scrollTo(0, 0); } return; }
    if (!here) return; back(); edit(id, got); empty(''); go({v: 'ideasedit'});
  }
  const acts = {
    ideashots: d => { if (tray.id !== d.id) empty(d.id); go({v: 'ideashots'}); }, ideadrop: d => { URL.revokeObjectURL(tray.shots.splice(+d.i, 1)[0].url); tray.why = ''; paint(); }, ideasread: read, ideastop: () => { job = null; draw(); },
    ideasedit: d => { if (top()?.v === 'ideashots') back(); edit(d.id); go({v: 'ideasedit'}); },
    ideanew: () => { ed.list.push({t: '', d: '', p: ''}); paint(); const l = document.querySelectorAll('.idea'); l[l.length - 1].querySelector('textarea').focus(); }, ideaout: d => { const x = ed.list.splice(+d.i, 1)[0]; paint(); const mine = ed; if (x.t || x.d) toast('Idea removed', 'Undo', () => { if (ed === mine && top()?.v === 'ideasedit') { ed.list.splice(+d.i, 0, x); paint(); } }); }
  };
  async function submit(id) {
    if (id !== 'ideasform' || !ed) return; const {id: item, list} = ed, was = byId(item).ideas || [], now = tidy(list), b = $('#ideasform .foot .btn'); if (!now.length && !was.length) { toast('Write at least one idea first.'); return; } b.disabled = true;
    if (await save(() => S.setIdeas(item, now))) { if (top()?.v === 'ideasedit') { back(); $('#ideas')?.scrollIntoView({block: 'start'}); } toast('Key ideas saved', ...(was.length ? ['Undo', () => save(() => S.setIdeas(item, was))] : [])); } else b.disabled = false;
  }
  document.addEventListener('change', e => { const t = e.target; if (t.id !== 'ideaphotos') return; const f = [...t.files], room = SHOTS - tray.shots.length; for (const file of f.slice(0, room)) tray.shots.push({file, url: URL.createObjectURL(file)}); tray.why = ''; paint(); if (f.length > room) toast(`Up to ${SHOTS} photos fit. ${f.length - room} ${f.length - room === 1 ? 'was' : 'were'} left out.`); });
  document.addEventListener('input', e => { const d = e.target.dataset; if (d.idea && ed) { ed.list[+d.i][d.idea] = e.target.value; } });
  return {section, views, acts, submit, leave: v => { if (v === 'ideashots') job = null; if (v === 'ideasedit') ed = null; }, text: b => (b.ideas || []).map(x => [x.t, x.d].filter(Boolean).join(': ') + (x.p ? ` (page ${x.p})` : '')).join('\n')};
};
