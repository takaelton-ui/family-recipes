// Games: what is inside a box, which pieces are there, who won, and how to play.
window.LibraryGames = c => {
  'use strict';
  const {S, h, opts, ico, bar, clean, fold, words, day, today, newId, people, nameOf, byId, toast, save, patch, top, go, back, draw, pages} = c, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const TYPES = ['Board game', 'Strategy', 'Cards', 'Dice', 'Skill', 'Quiz and words', 'Party', 'Puzzle', 'For children', 'Collection'], STATES = [['here', 'Here'], ['look', 'Looking'], ['gone', 'Gone']];
  const NEED = 'Games inside a box, pieces and scores need a small database update first. Run library-games.sql in Supabase.';
  const long = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '', num = (v, m) => Math.max(0, Math.min(m, parseInt(v) || 0)), list = v => Array.isArray(v) ? v : [], tag = () => newId().slice(0, 8), key = v => words(v);
  // Only what we know, in the right shape; what is empty is left out.
  function tidy(g) {
    g = g && typeof g === 'object' ? g : {}; const slim = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v && (!Array.isArray(v) || v.length)));
    const pieces = list(g.pieces).slice(0, 60).map(p => ({id: clean(p.id, 12) || tag(), name: clean(p.name, 80), state: ['look', 'gone'].includes(p.state) ? p.state : 'here'})).filter(p => p.name), ids = new Set(pieces.map(p => p.id));
    const inside = list(g.inside).slice(0, 40).map(u => { const minP = num(u.minP, 99); return slim({id: clean(u.id, 12) || tag(), name: clean(u.name, 80), nl: clean(u.nl, 80), type: TYPES.includes(u.type) ? u.type : '', minP, maxP: Math.max(minP, num(u.maxP, 99)), mins: num(u.mins, 999), age: num(u.age, 99), note: clean(u.note, 200), how: long(u.how, 2500), needs: list(u.needs).filter(n => ids.has(n))}); }).filter(u => u.name);
    return slim({type: TYPES.includes(g.type) ? g.type : '', how: long(g.how, 2500), house: long(g.house, 1500), inside, pieces});
  }
  const inside = b => b?.game?.inside || [], pieces = b => b?.game?.pieces || [], unit = (b, id) => inside(b).find(u => u.id === id);
  // Every game in a box counts as a game of its own; a normal box is one game. What a game does not say, the box does.
  const units = b => inside(b).length ? inside(b).map(u => ({...u, minP: u.minP || b.minP, maxP: u.maxP || b.maxP, age: u.age || b.age})) : [{...b, name: b.title, type: b.game?.type, needs: pieces(b).map(p => p.id)}];
  const missing = (b, u) => pieces(b).filter(p => p.state !== 'here' && (u.needs || []).includes(p.id));
  const asked = f => !!(f.players || f.time || f.age || f.type || f.ready);
  const fits = (b, u, f) => !(f.players && !(u.minP && u.minP <= +f.players && u.maxP >= +f.players) || f.time && !(u.mins && u.mins <= +f.time) || f.age && !(u.age && u.age <= +f.age) || f.type && u.type !== f.type && b.game?.type !== f.type || f.ready && missing(b, u).length);
  const hit = (b, f) => !asked(f) || b.kind === 'game' && units(b).some(u => fits(b, u, f));
  const names = b => [b.game?.type, ...inside(b).flatMap(u => [u.name, u.nl, u.type])];
  const range = u => u.minP ? u.maxP > u.minP ? `${u.minP}–${u.maxP} players` : `${u.minP} ${u.minP === 1 ? 'player' : 'players'}` : '', facts = u => [range(u), u.mins ? `about ${u.mins} min` : ''].filter(Boolean).join(' · ');
  // Which games in the box are the reason it is in the list.
  function why(b, f, q) {
    if (!inside(b).length) return ''; const w = words(q).split(' ').filter(Boolean); if (!asked(f) && !w.length) return '';
    const l = units(b).filter(u => fits(b, u, f)), named = w.length ? l.filter(u => w.every(x => words([u.name, u.nl, u.type].join(' ')).includes(x))) : [], got = named.length ? named : asked(f) ? l : []; return got.length ? got.map(u => u.name).join(', ') : '';
  }

  /* ---- scores ---- */
  const rounds = () => c.rounds(), who = x => x.p && nameOf(x.p) || x.n || 'Someone', ofGame = (b, u) => rounds().filter(r => r.item === b.id && (!u || r.unit === u.id)).sort((x, y) => y.day.localeCompare(x.day) || (y.at || '').localeCompare(x.at || ''));
  function tally(rs) { const m = new Map(); for (const r of rs) for (const x of r.who) { const n = who(x), t = m.get(n) || {n, played: 0, won: 0}; t.played++; if (x.w) t.won++; m.set(n, t); } return [...m.values()].sort((a, b) => b.won - a.won || a.played - b.played || a.n.localeCompare(b.n)); }
  const won = r => { const l = r.who.filter(x => x.w).map(who); return l.length ? `${l.join(' and ')} won` : 'No winner'; }, title = r => { const b = byId(r.item), u = b && unit(b, r.unit); return u ? u.name : r.name || (b ? b.title : 'A game'); };
  const board = rs => { const t = tally(rs); return t.length ? `<table class="wins"><thead><tr><th>Name</th><th>Won</th><th>Played</th></tr></thead><tbody>${t.map(x => `<tr><td>${h(x.n)}</td><td><b>${x.won}</b></td><td>${x.played}</td></tr>`).join('')}</tbody></table>` : ''; };
  const log = (rs, name) => rs.map(r => `<div class="rnd"><span><b>${h(name ? title(r) : won(r))}</b><span class="soft">${h([name ? won(r) : '', day(r.day), r.who.map(who).join(', '), r.note].filter(Boolean).join(' · '))}</span></span><button class="link" data-a="rounddrop" data-id="${h(r.id)}" aria-label="Remove the score of ${h(title(r))}, ${h(day(r.day))}">Remove</button></div>`).join('');

  /* ---- parts of the page of one box ---- */
  const chip = (b, u) => { const m = missing(b, u); return m.length ? `<span class="state no">Missing: ${h(m.map(p => p.name).join(', '))}</span>` : (u.needs || []).length ? '<span class="state">Ready to play</span>' : ''; };
  const pieceRow = (b, p) => `<div class="piece"><b>${h(p.name)}</b><div class="seg" role="group" aria-label="${h(p.name)}">${STATES.map(([v, t]) => `<button data-a="piece" data-id="${h(b.id)}" data-p="${h(p.id)}" data-v="${v}" aria-pressed="${p.state === v}">${t}</button>`).join('')}</div></div>`;
  let reading = null, lastWrite = Promise.resolve();
  const readPanel = b => reading?.id === b.id ? `<div class="panel" role="status"><p>${h(reading.t)}</p></div>` : `<div class="panel"><p>Photograph the back of the box, what is inside and the rules. The app fills in what is still empty.</p><label class="btn second">${ico.cam}Choose up to 4 photos<input id="boxphotos" type="file" accept="image/*" multiple class="hide"></label></div>`;
  function section(b) {
    if (S.noGames) return `<p class="soft">${NEED}</p>`; const g = b.game || {}, rs = ofGame(b), us = inside(b), look = pieces(b).filter(p => p.state === 'look').length;
    return `${us.length || !b.want ? `<section><h2>${us.length ? 'Games inside' : 'One box, more games?'}</h2>${us.length ? us.map(u => `<button class="inner" data-a="unit" data-id="${h(b.id)}" data-u="${h(u.id)}"><span><b>${h(u.name)}</b><span class="soft">${h([u.nl && fold(u.nl) !== fold(u.name) ? u.nl : '', facts(u)].filter(Boolean).join(' · '))}</span>${chip(b, u)}</span>${c.I('<path d="M9 4.500 16.500 12 9 19.500"/>')}</button>`).join('') : '<p class="soft">Give each game its own players, time and score.</p>'}<button class="link" data-a="unitnew">Add a game to this box</button></section>` : ''}
    ${g.how ? `<section><h2>How to play</h2><p class="notes">${h(g.how)}</p></section>` : ''}${g.house ? `<section><h2>Our house rules</h2><p class="notes">${h(g.house)}</p></section>` : ''}
    ${b.want ? '' : `<section><h2>Pieces</h2>${pieces(b).length ? `<p class="soft">${look ? `${look} still to find.` : pieces(b).some(p => p.state === 'gone') ? 'Nothing left to look for.' : 'Everything is here.'}</p>${pieces(b).map(p => pieceRow(b, p)).join('')}` : '<p class="soft">Write down what belongs in the box, so you can see what is missing.</p>'}<form id="piecenew" class="row"><input id="piecename" maxlength="80" placeholder="Add a piece, such as 6 dice" aria-label="Add a piece" required autocomplete="off"><button class="link">Add</button></form></section>${readPanel(b)}`}
    ${rs.length ? `<section><h2>Scores</h2>${board(rs)}${log(rs.slice(0, 5), us.length > 0)}${rs.length > 5 ? `<button class="link" data-a="scores" data-id="${h(b.id)}">All ${rs.length} scores</button>` : ''}</section>` : ''}`;
  }
  // The rows above the games: the scoreboard and what is still to find.
  const strip = () => { if (S.noGames) return ''; const n = c.books().filter(b => !b.want).flatMap(pieces).filter(p => p.state === 'look').length, r = rounds().filter(x => byId(x.item)).length, row = (a, t, s) => `<button class="tofix" data-a="${a}"><span>${t}</span><span class="soft">${s}</span>${c.I('<path d="M9 4.500 16.500 12 9 19.500"/>')}</button>`; return (n ? row('tofind', 'Still to find', `${n} ${n === 1 ? 'piece' : 'pieces'}`) : '') + (r ? row('scores', 'Scoreboard', `${r} played`) : ''); };
  const filters = f => { const has = [...new Set(c.books().filter(b => b.kind === 'game' && !b.want).flatMap(b => [b.game?.type, ...inside(b).map(u => u.type)]).filter(Boolean))].sort(); return (has.length ? `<label class="f">Type<select id="g4" data-f="type">${opts(has, f.type, 'Any')}</select></label>` : '') + (S.noGames ? '' : `<label class="f">Pieces<select id="g5" data-f="ready">${opts([['yes', 'Ready to play']], f.ready, 'Any')}</select></label>`); };

  /* ---- writing ---- */
  // One change after the other, each on the newest version, so quick taps cannot undo each other.
  function change(id, fn) { const run = async () => { const b = byId(id); if (!b) return false; const g = JSON.parse(JSON.stringify(b.game || {})); g.inside ||= []; g.pieces ||= []; fn(g); return patch(id, {game: tidy(g)}); }; return lastWrite = lastWrite.then(run, run); }
  // What a photo adds: nothing that is already filled in is changed.
  function merge(b, x) {
    x = x || {}; const add = {}, got = [], g = tidy(JSON.parse(JSON.stringify(b.game || {}))); g.inside ||= []; g.pieces ||= [];
    for (const [k, n, v] of [['title', 'name', clean(x.title)], ['publisher', 'maker', clean(x.publisher)], ['minP', 'players', num(x.minP, 99)], ['mins', 'time', num(x.mins, 999)], ['age', 'age', num(x.age, 99)], ['summary', 'summary', long(x.summary, 1500)]]) if (!b[k] && v) { add[k] = v; got.push(n); }
    if (add.minP) add.maxP = Math.max(add.minP, num(x.maxP, 99)); if (add.summary) add.summaryFrom = 'the box';
    if (!g.type && TYPES.includes(x.type)) { g.type = x.type; got.push('type'); } if (!g.how && long(x.how, 2500)) { g.how = long(x.how, 2500); got.push('how to play'); }
    let np = 0, ni = 0; for (const p of list(x.pieces)) { const n = clean(p.name, 80); if (n && !g.pieces.some(o => key(o.name) === key(n))) { g.pieces.push({id: tag(), name: n, state: p.seen === 'no' ? 'look' : 'here'}); np++; } }
    for (const u of list(x.inside)) {
      const n = clean(u.name, 80), nl = clean(u.nl, 80); if (!n) continue; let o = g.inside.find(o => key(o.name) === key(n) || nl && key(o.nl) === key(nl)); if (!o) { o = {id: tag(), name: n}; g.inside.push(o); ni++; }
      const needs = list(u.needs).map(v => g.pieces.find(p => key(p.name) === key(v))?.id).filter(Boolean); for (const [k, v] of Object.entries({nl, type: u.type, minP: u.minP, maxP: u.maxP, mins: u.mins, age: u.age, how: u.how, needs})) if (!(o[k]?.length ?? o[k])) o[k] = v;
    }
    if (ni) got.push(`${ni} ${ni === 1 ? 'game' : 'games'} inside`); if (np) got.push(`${np} ${np === 1 ? 'piece' : 'pieces'}`); add.game = tidy(g); return {add, got, changed: got.length > 0 || JSON.stringify(add.game) !== JSON.stringify(tidy(b.game))};
  }
  async function readBox(id, files) {
    const tell = t => { reading = t ? {id, t} : null; if (top()?.v === 'book' && top().id === id) draw(); }; tell('Reading your photos. This can take up to a minute…');
    let m; try { const x = await S.readBox(await pages(files)), b = byId(id); if (!b) return; const r = merge(b, x); if (r.changed && !await patch(id, r.add)) m = ''; else m = r.got.length ? `Added: ${r.got.join(', ')}. Please check.` : r.changed ? 'The games in the box now have more details.' : 'Nothing new could be read. Try closer, with less shine.'; } catch (e) { m = e.message; }
    tell(''); if (m) toast(m);
  }

  /* ---- screens ---- */
  let rd = null, ue = null;                                    // the score, or the game in a box, that is being filled in
  const views = {
    unit: t => {
      const b = byId(t.id), u = b && unit(b, t.u); if (!u) return bar('Game') + '<main class="page"><p>This game is no longer in the box.</p></main>'; const x = units(b).find(y => y.id === u.id), rs = ofGame(b, u);
      return bar('Game', `<button class="link" data-a="unitedit" style="padding:0 10px">Edit</button>`) + `<main class="page"><div><h1 class="big">${h(u.name)}</h1><p class="soft">From ${h(b.title)}</p></div>${chip(b, u)}<button class="btn" data-a="round" data-id="${h(b.id)}" data-u="${h(u.id)}">We played this</button>
      <dl>${[['Dutch name', u.nl], ['Players', range(x).replace(/ players?/, '')], ['Time', u.mins ? `About ${u.mins} minutes` : ''], ['Age', x.age ? `${x.age} and up` : ''], ['Type', u.type], ['Versions', u.note], ['You need', (u.needs || []).map(n => pieces(b).find(p => p.id === n)?.name).filter(Boolean).join(', ')]].filter(y => y[1]).map(([k, v]) => `<dt>${k}</dt><dd>${h(v)}</dd>`).join('')}</dl>
      ${u.how ? `<section><h2>How to play</h2><p class="notes">${h(u.how)}</p></section>` : ''}${b.game.house ? `<section><h2>Our house rules</h2><p class="notes">${h(b.game.house)}</p></section>` : ''}${rs.length ? `<section><h2>Scores</h2>${board(rs)}${log(rs.slice(0, 20))}</section>` : ''}</main>`;
    },
    unitedit: () => {
      if (!ue) return ''; const u = ue.u, b = byId(ue.id), f = (k, t, x = '') => `<label class="f">${t}<input id="u-${k}" data-ue="${k}" value="${h(u[k] || '')}" ${x}></label>`;
      return bar(ue.old ? 'Edit the game' : 'New game in this box') + `<form class="page" id="unitform" autocomplete="off">${f('name', 'Name', 'required maxlength="80"')}${f('nl', 'Dutch name', 'maxlength="80"')}<label class="f">Type<select id="u-type" data-ue="type">${opts(TYPES, u.type, 'None')}</select></label>
      <div class="two">${f('minP', 'Fewest players', 'inputmode="numeric" maxlength="2"')}${f('maxP', 'Most players', 'inputmode="numeric" maxlength="2"')}</div><div class="two">${f('mins', 'Minutes to play', 'inputmode="numeric" maxlength="3"')}${f('age', 'Youngest age', 'inputmode="numeric" maxlength="2"')}</div>${f('note', 'Versions or remarks', 'maxlength="200"')}
      ${pieces(b).length ? `<fieldset class="ticks"><legend>Pieces this game needs</legend>${pieces(b).map(p => `<label><input type="checkbox" data-un="${h(p.id)}"${(u.needs || []).includes(p.id) ? ' checked' : ''}>${h(p.name)}</label>`).join('')}</fieldset>` : ''}
      <label class="f">How to play<textarea id="u-how" data-ue="how" maxlength="2500">${h(u.how || '')}</textarea></label><div class="foot"><button class="btn">Save game</button></div>${ue.old ? '<button type="button" class="btn plain" data-a="unitdrop">Remove from this box</button>' : ''}</form>`;
    },
    round: () => {
      if (!rd) return ''; const b = byId(rd.item), us = inside(b), all = [...people().map(p => ({p: p.id, n: p.name})), ...rd.guests.map(n => ({p: '', n}))], id = x => x.p || 'g:' + x.n, on = all.filter(x => rd.on.has(id(x)));
      const chips = (xs, set, a) => `<div class="chips">${xs.map(x => `<button type="button" data-a="${a}" data-id="${h(id(x))}" aria-pressed="${set.has(id(x))}">${h(x.n)}</button>`).join('')}</div>`;
      return bar('We played') + `<form class="page" id="roundform" autocomplete="off"><h1 class="big">${h(us.length ? unit(b, rd.unit)?.name || b.title : b.title)}</h1>${us.length ? `<label class="f">Which game<select id="r-unit">${opts(us.map(u => [u.id, u.name]), rd.unit, 'Choose a game')}</select></label>` : ''}<label class="f">Day<input id="r-day" type="date" max="${today()}" value="${h(rd.day)}" required></label>
      <section class="ask"><h2>Who played?</h2>${chips(all, rd.on, 'rwho')}<div class="row"><input id="r-guest" maxlength="40" placeholder="Someone else" aria-label="Name of someone else"><button type="button" class="link" data-a="rguest">Add</button></div></section>
      <section class="ask"><h2>Who won?</h2>${on.length ? chips(on, rd.win, 'rwin') + '<p class="soft">Tap more than one for a team. Leave everyone off when it was a draw.</p>' : '<p class="soft">First choose who played.</p>'}</section><label class="f">Score or remark (optional)<input id="r-note" maxlength="200" value="${h(rd.note)}"></label><div class="foot"><button class="btn"${on.length && (!us.length || rd.unit) ? '' : ' disabled'}>Save</button></div></form>`;
    },
    scores: t => {
      const b = t.id && byId(t.id), rs = rounds().filter(r => b ? r.item === b.id : byId(r.item)).sort((x, y) => y.day.localeCompare(x.day) || (y.at || '').localeCompare(x.at || '')); const per = new Map(); for (const r of rs) { const k = r.item + '|' + (r.unit || ''); per.has(k) || per.set(k, []); per.get(k).push(r); }
      return bar('Scoreboard') + `<main class="page">${rs.length ? `${b ? `<h1 class="big">${h(b.title)}</h1>` : ''}${board(rs)}<section><h2>Per game</h2>${[...per.values()].sort((x, y) => y.length - x.length).map(l => { const top = tally(l).filter(x => x.won); return `<div class="rnd"><span><b>${h(title(l[0]))}</b><span class="soft">${h(`${l.length} played${top.length ? ' · ' + top.map(x => `${x.n} ${x.won}`).join(', ') : ''}`)}</span></span></div>`; }).join('')}</section><section><h2>Last played</h2>${log(rs.slice(0, 60), true)}</section>` : '<p>No scores yet. Open a game and tap “We played this”.</p>'}</main>`;
    },
    tofind: () => { const l = c.books().filter(b => !b.want && pieces(b).some(p => p.state !== 'here')); return bar('Still to find') + `<main class="page">${l.length ? '<p>Tap Here when a piece turns up.</p>' + l.map(b => `<section><h2>${h(b.title)}</h2>${pieces(b).filter(p => p.state !== 'here').sort((x, y) => (x.state === 'gone') - (y.state === 'gone')).map(p => pieceRow(b, p)).join('')}<button class="link" data-a="book" data-id="${h(b.id)}">Open the box</button></section>`).join('') : '<p>Everything is where it should be.</p>'}</main>`; }
  };
  const paint = () => { const y = scrollY, note = $('#r-note'), d = $('#r-day'); if (rd && note) { rd.note = note.value; rd.day = d.value; } draw(); scrollTo(0, y); };
  const flip = (set, v) => set.has(v) ? set.delete(v) : set.add(v);
  const addGuest = () => { const n = clean($('#r-guest').value, 40); if (!n) return; const p = people().find(x => fold(x.name) === fold(n)); if (p) rd.on.add(p.id); else { if (!rd.guests.some(x => fold(x) === fold(n))) rd.guests.push(n); rd.on.add('g:' + rd.guests.find(x => fold(x) === fold(n))); } paint(); };
  const acts = {
    unit: d => go({v: 'unit', id: d.id, u: d.u}), tofind: () => go({v: 'tofind'}), scores: d => go({v: 'scores', id: d.id || ''}),
    unitnew: () => { ue = {id: top().id, u: {id: tag()}}; go({v: 'unitedit'}); $('#u-name').focus(); },
    unitedit: () => { const t = top(), u = unit(byId(t.id), t.u); ue = {id: t.id, old: true, u: JSON.parse(JSON.stringify(u))}; go({v: 'unitedit'}); },
    unitdrop: async () => { const {id, u} = ue, old = byId(id).game; if (await change(id, g => { g.inside = g.inside.filter(x => x.id !== u.id); })) { back(); if (top()?.v === 'unit') back(); toast(`${u.name} removed`, 'Undo', () => patch(id, {game: old})); } },
    piece: async (d, el) => { const id = d.id; if (el.getAttribute('aria-pressed') === 'true') return; for (const x of el.parentNode.children) x.setAttribute('aria-pressed', x === el); await change(id, g => { const p = g.pieces.find(x => x.id === d.p); if (p) p.state = d.v; }); },
    round: d => { const b = byId(d.id), last = ofGame(b)[0]; rd = {item: b.id, unit: d.u || '', day: today(), on: new Set(last ? last.who.map(x => x.p && nameOf(x.p) ? x.p : 'g:' + who(x)) : [S.me]), guests: last ? last.who.filter(x => !(x.p && nameOf(x.p))).map(who) : [], win: new Set(), note: ''}; go({v: 'round'}); },
    rwho: d => { flip(rd.on, d.id); if (!rd.on.has(d.id)) rd.win.delete(d.id); paint(); }, rwin: d => { flip(rd.win, d.id); paint(); }, rguest: addGuest,
    rounddrop: async d => { const r = rounds().find(x => x.id === d.id); if (r && await save(() => S.hideRound(r.id, true))) toast('Score removed', 'Undo', () => save(() => S.hideRound(r.id, false))); }
  };
  const submit = async id => {
    if (id === 'piecenew') { const n = clean($('#piecename').value, 80), item = top().id; if (n) { const y = scrollY; if (await change(item, g => { if (!g.pieces.some(p => key(p.name) === key(n))) g.pieces.push({id: tag(), name: n, state: 'here'}); })) { scrollTo(0, y); $('#piecename')?.focus({preventScroll: true}); } } }
    if (id === 'unitform') { const {id: item, u} = ue; if (!clean(u.name)) return; const b = $('#unitform .foot .btn'); b.disabled = true; if (await change(item, g => { const i = g.inside.findIndex(x => x.id === u.id); i < 0 ? g.inside.push(u) : g.inside[i] = u; })) { ue = null; back(); toast('Saved'); } else b.disabled = false; }
    if (id === 'roundform') {
      if (document.activeElement?.id === 'r-guest' && $('#r-guest').value.trim()) return addGuest();
      const b = byId(rd.item), day = $('#r-day').value; if (!day || day > today()) { toast('Choose a day that is not in the future.'); return; } const who = [...rd.on].map(k => ({...(k.startsWith('g:') ? {p: '', n: k.slice(2)} : {p: k, n: nameOf(k)}), w: rd.win.has(k)}));
      const go = $('#roundform .foot .btn'); go.disabled = true; const r = {id: rd.key ||= newId(), item: b.id, unit: rd.unit, name: unit(b, rd.unit)?.name || b.title, day, who, note: clean($('#r-note').value)}; if (await save(() => S.addRound(r))) { rd = null; back(); toast(who.some(x => x.w) ? won(r) + '. Saved.' : 'Saved'); } else go.disabled = false;
    }
  };
  document.addEventListener('input', e => { const d = e.target.dataset; if (d.ue && ue) ue.u[d.ue] = e.target.value; });
  document.addEventListener('change', e => {
    const t = e.target; if (t.dataset.un && ue) { const s = new Set(ue.u.needs || []); t.checked ? s.add(t.dataset.un) : s.delete(t.dataset.un); ue.u.needs = [...s]; } if (t.id === 'r-unit' && rd) { rd.unit = t.value; paint(); }
    if (t.id === 'boxphotos') { const f = [...t.files].slice(0, 4), id = top().id; t.value = ''; if (f.length) readBox(id, f); }
  });
  // The extra lines in the form of a game.
  const form = b => S.noGames ? '' : `<label class="f">Type<select id="e-type" data-g="type">${opts(TYPES, b.game?.type, 'None')}</select></label>`, form2 = b => S.noGames ? '' : `<label class="f">How to play<textarea id="e-how" data-g="how" maxlength="2500">${h(b.game?.how || '')}</textarea></label><label class="f">Our house rules<textarea id="e-house" data-g="house" maxlength="1500">${h(b.game?.house || '')}</textarea></label>`;
  return {tidy, hit, why, names, section, strip, filters, views, acts, submit, merge, form, form2, inside, pieces, rounds: ofGame, live: ['unit', 'scores', 'tofind'], NEED};
};
