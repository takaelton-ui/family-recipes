{
const S = window.LibraryStore, Find = window.BookSearch;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = v => fold(v).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const clean = (v, n = 200) => v == null || typeof v === 'object' ? '' : String(v).replace(/\s+/g, ' ').trim().slice(0, n);
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, 0), String(d.getDate()).padStart(2, 0)].join('-'); };
const day = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? new Date(y, m - 1, d).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'}) : ''; };
const I = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const ico = {
  back: I('<path d="M20 12H4m7-7-7 7 7 7"/>'), plus: I('<path d="M12 5v14M5 12h14"/>'), gear: I('<path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>'),
  find: I('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 5 5"/>'), shelf: I('<path d="M3 20h18M5 20V5h4v15M9 8h4v12m1.500 0L18 6.500l3 .8L18.500 20"/>'),
  lent: I('<path d="M4 8h14m-4-4 4 4-4 4M20 16H6m4-4-4 4 4 4"/>'), wish: I('<path d="M6 3h12v18l-6-5-6 5z"/>'), bag: I('<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>'), cam: I('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/>'),
  star: I('<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>')
};
const GENRES = ['Fiction','Children','Biography','History','Religion','Business','Personal growth','Science and technology','Health','Cooking','Travel','Arts','Language','Reference','Other'];
const isGame = b => b?.kind === 'game';
const isThesis = b => b?.kind === 'thesis', noun = b => isGame(b) ? 'game' : isThesis(b) ? 'thesis' : 'book';
const NAMES = {book: 'Books', game: 'Games', tool: 'Tools', thesis: 'PhD theses', museum: 'Museum'};
const KINDS = [['book', 'Book'], ['game', 'Game'], ['thesis', 'PhD thesis']];
const inKind = b => (b.kind || 'book') === ui.kind;
const count = (n, k = ui.kind) => k === 'thesis' ? `${n} ${n === 1 ? 'thesis' : 'theses'}` : `${n} ${k === 'game' ? 'game' : 'book'}${n === 1 ? '' : 's'}`;
const TH = ['uni', 'group', 'supervisors', 'field', 'topics', 'know'];
const cleanThesis = t => { t = t || {}; const o = Object.fromEntries(TH.map(k => [k, clean(t[k], k === 'topics' || k === 'supervisors' ? 400 : 200)])); o.defended = /^\d{4}-\d{2}-\d{2}$/.test(t.defended || '') ? t.defended : ''; o.doi = Find.doi(t.doi); o.link = /^https:\/\/[^\s"<>]+$/.test(t.link || '') ? String(t.link).slice(0, 500) : ''; return Object.fromEntries(Object.entries(o).filter(x => x[1])); };
const NEED_THESES = 'Theses need a small database update first. Run library-theses.sql in Supabase.';
const range = b => b.minP ? b.maxP > b.minP ? `${b.minP}–${b.maxP} players` : `${b.minP} ${b.minP === 1 ? 'player' : 'players'}` : '';
const inBox = b => { const n = b.game?.inside?.length || 0; return n ? `${n} ${n === 1 ? 'game' : 'games'}` : ''; };
const play = b => [inBox(b), range(b), b.mins ? `${b.mins} min` : '', b.age ? `age ${b.age}+` : ''].filter(Boolean).join(' · ');
const CLOTH = [['#6b1428','#f6dfc0'],['#14342b','#ecd9a0'],['#1d3557','#f3e6cf'],['#c98a1b','#22160a'],['#efe3cb','#40191f'],['#1b1718','#e8c987'],['#b5452b','#fff0dd'],['#4f6d7a','#fff'],['#55305c','#f2d9e6'],['#9aa67b','#1d2413'],['#d9a5a0','#3d1218'],['#2b5f75','#fdf0d5']];
const hash = s => { let n = 7; for (const c of String(s)) n = (n * 31 + c.codePointAt(0)) >>> 0; return n; };
const cloth = b => { const [c, k] = CLOTH[hash(words(b.series || b.title)) % CLOTH.length], n = hash(words(b.title) + 'x'); return `--c:${c};--k:${k};--sf:${n % 2 ? '&quot;Bodoni Moda&quot;,serif' : '&quot;Figtree&quot;,sans-serif'}`; };
const size = b => { const n = hash(words(b.title) + 'size'), long = b.title.length > 17; return `--w:${long ? 50 + n % 9 : 32 + n % 13}px;--t:${(long ? 172 : 150) + (n >> 5) % 32}px`; };

let ready = false, dead = '', Q = null, K = null, G = null, TL = null, MU = null;                     // G: games inside a box, pieces and scores (games.js)
let books = [], home = {people: [], shelves: []}, all = false, busy = null, lending = false;
let ui = {kind: 'book', tab: 'library', q: '', look: 'spines', group: 'shelf', open: false, f: {}};
try { const l = localStorage.getItem('library-look'); if (['spines', 'covers', 'list'].includes(l)) ui.look = l; } catch { /* no storage */ }
let stack = [], draft = null, picks = null;               // screens on top of a tab
const shelves = () => home.shelves || [], people = () => home.people || [];
const shelfName = id => shelves().find(s => s.id === id)?.name || '';
const byId = id => books.find(b => b.id === id);
const newId = () => crypto.randomUUID();
const nameOf = id => people().find(p => p.id === id)?.name || '';
const coverOk = u => /^(https:\/\/(books\.google\.com|covers\.openlibrary\.org)\/|photo:[0-9a-f-]{36}\.jpg$)/.test(u || '') ? u : '';
const writers = b => String(b.authors || '').split(',').map(a => a.replace(/\(.*?\)/g, '').trim()).filter(Boolean);
const long = (v, n = 3900) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const top = () => stack[stack.length - 1];

/* ---- messages and saving ---- */
let tt;
function toast(msg, label, fn) {
  const t = $('#toast'); t.textContent = ''; const s = document.createElement('span'); s.textContent = msg; t.append(s);
  if (fn) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); }
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, fn ? 9000 : 4500);
}
async function save(fn) {
  try { await fn(); } catch (e) { toast('Not saved. ' + e.message); return false; }
  await refresh(); return true;
}
const put = (id, data) => save(() => S.add([{...data, id}]));
const patch = (id, data) => save(() => S.change(id, data));
const mark = (b, m) => save(() => S.mark(b.id, {...(b.readers?.[S.me] || {}), ...m}));

/* ---- book rules ---- */
const isbnOk = s => {
  s = String(s || '').replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{13}$/.test(s)) return [...s].reduce((a, c, i) => a + c * (i % 2 ? 3 : 1), 0) % 10 === 0 && /^97[89]/.test(s) ? s : '';
  if (/^\d{9}[\dX]$/.test(s)) return [...s].reduce((a, c, i) => a + (c === 'X' ? 10 : +c) * (10 - i), 0) % 11 === 0 ? s : '';
  return '';
};
const is13 = s => { if (s.length !== 10) return s; const b = '978' + s.slice(0, 9), t = [...b].reduce((a, c, i) => a + c * (i % 2 ? 3 : 1), 0); return b + (10 - t % 10) % 10; };
function twin(x, skip) {
  const t = words(x.title), a = words(x.authors).split(' ').filter(w => w.length > 2), n = isbnOk(x.isbn);
  return books.find(b => b.id !== skip && isGame(b) === isGame(x) && ((n && isbnOk(b.isbn) && is13(n) === is13(isbnOk(b.isbn))) ||
    (t && words(b.title) === t && (!a.length || !b.authors || words(b.authors).split(' ').some(w => a.includes(w))))));
}
const num = (v, m) => Math.max(0, Math.min(m, parseInt(v) || 0));
const tidy = x => ({reviews: long(x.reviews, 5900), cover: coverOk(clean(x.cover, 500)), summary: long(x.summary, x.kind === 'thesis' ? 7900 : 3900), thesis: x.kind === 'thesis' ? cleanThesis(x.thesis) : {}, game: x.kind === 'game' ? G.tidy(x.game) : {}, summaryFrom: long(x.summary) ? clean(x.summaryFrom, 80) : '', kind: x.kind === 'game' || x.kind === 'thesis' ? x.kind : 'book', minP: num(x.minP, 99), maxP: Math.max(num(x.minP, 99), num(x.maxP, 99)), mins: num(x.mins, 999), age: num(x.age, 99), title: clean(x.title), authors: clean(x.authors), series: clean(x.series), seriesNo: clean(x.seriesNo, 10), language: clean(x.language, 40), genre: GENRES.includes(x.genre) ? x.genre : '', isbn: isbnOk(clean(x.isbn, 30)), publisher: clean(x.publisher), year: /^\d{4}$/.test(clean(x.year)) ? clean(x.year) : '', pages: Math.max(0, Math.min(9999, parseInt(x.pages) || 0))});
const blank = () => ({...tidy({kind: ui.kind}), played: [], shelf: '', owner: '', want: false, notes: '', readers: {}, loan: null, loans: []});
const body = b => { const {id, ...r} = b; return JSON.parse(JSON.stringify(r)); };
const last = a => { const f = String(a || '').split(/[,;&]| and /)[0].trim().split(' '); return f[f.length - 1] || ''; };
const order = (a, b) => fold(last(a.authors)).localeCompare(fold(last(b.authors))) || fold(a.series).localeCompare(fold(b.series)) || (parseFloat(a.seriesNo) || 0) - (parseFloat(b.seriesNo) || 0) || fold(a.title).localeCompare(fold(b.title));

/* ---- pieces ---- */
const short = b => b.title.split(': ')[0].replace(/[’‘]/g, "'");
const spine = b => `<div class="slot"><button class="spine${b.loan ? ' out' : ''}" style="${cloth(b)};${size(b)}" data-a="book" data-id="${h(b.id)}" aria-label="${h(b.title)}${b.authors ? ' by ' + h(b.authors) : ''}${b.loan ? ', lent to ' + h(b.loan.to) : ''}"><b>${h(short(b))}</b>${b.loan || short(b).length < 24 ? `<i>${h(b.loan ? 'Lent' : last(b.authors))}</i>` : ''}</button></div>`;
const box = b => `<button class="spine box${b.loan ? ' out' : ''}" style="${cloth(b)}" data-a="book" data-id="${h(b.id)}"><b>${h(b.title)}</b><i>${h(b.loan ? 'Lent to ' + b.loan.to : [inBox(b), range(b), b.mins ? b.mins + ' min' : ''].filter(Boolean).join(' · '))}</i></button>`;
const boxes = l => { let o = ''; for (let i = 0; i < l.length; i += 3) o += `<div class="slot pile">${l.slice(i, i + 3).map(box).join('')}</div>`; return o; };
const pic = b => coverOk(b.cover) && S.coverLink(b.cover) ? `<img src="${h(S.coverLink(b.cover))}" alt="" loading="lazy">` : '';
const front = b => `<button class="face" data-a="book" data-id="${h(b.id)}" aria-label="${h(b.title)}"><span class="cover${isGame(b) ? ' lid' : ''}${pic(b) ? ' real' : ''}" style="${cloth(b)}"><b>${h(short(b))}</b><i>${h(b.loan ? 'Lent to ' + b.loan.to : last(b.authors))}</i>${pic(b)}</span></button>`;
const line = b => `<button class="li" data-a="book" data-id="${h(b.id)}"><span class="mini" style="${cloth(b)}">${pic(b)}</span><span><b>${h(b.title)}</b><span class="soft">${h([isGame(b) ? play(b) : b.authors, b.want ? '' : shelfName(b.shelf)].filter(Boolean).join(' · '))}</span>${isGame(b) && G.why(b, ui.f, ui.q) ? `<span class="why">${h(G.why(b, ui.f, ui.q))}</span>` : ''}${b.loan ? `<span class="soft${b.loan.due && b.loan.due < today() ? ' warn' : ''}">Lent to ${h(b.loan.to)}${b.loan.due ? (b.loan.due < today() ? ', was due ' : ', due ') + day(b.loan.due) : ' since ' + day(b.loan.since)}</span>` : ''}</span><span class="soft">${h(b.year)}</span></button>`;
const opts = (list, v, none) => (none != null ? `<option value="">${h(none)}</option>` : '') + list.map(o => { const [k, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${h(k)}"${k === v ? ' selected' : ''}>${h(t)}</option>`; }).join('');
const shelfOpts = v => opts(shelves().map(s => [s.id, s.name]), v, 'No shelf yet') + '<option value="+">New shelf…</option>';
const bar = (t, extra = '') => `<header class="bar"><button class="icon" data-a="back" aria-label="Back">${ico.back}</button><h1>${h(t)}</h1>${extra}</header>`;
const uniq = k => [...new Set(books.filter(b => !b.want && inKind(b)).map(b => b[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b));

/* ---- home ---- */
function match(b) {
  const f = ui.f, q = words(ui.q);
  if (q && !q.split(' ').every(w => words([b.title, b.authors, b.series, b.genre, b.language, b.publisher, b.isbn, b.notes, b.loan?.to, shelfName(b.shelf), ...Object.values(b.thesis || {}), ...G.names(b)].join(' ')).includes(w))) return false;
  if (f.genre && b.genre !== f.genre || f.language && b.language !== f.language || f.owner && b.owner !== f.owner) return false;
  if (f.uni && b.thesis?.uni !== f.uni) return false;
  if (!G.hit(b, f)) return false;
  if (f.read) { const [s, ...p] = f.read.split(':'), got = b.readers?.[p.join(':')]?.s || ''; if (s === 'un' ? got === 'read' : got !== s) return false; }
  return true;
}
const GROUPS = {book: [['shelf','By shelf'],['author','By author'],['genre','By genre'],['language','By language']], thesis: [['shelf','By shelf'],['uni','By university'],['field','By field'],['year','By year'],['author','By author']]};
const groupBy = () => (GROUPS[ui.kind] || []).some(g => g[0] === ui.group) ? ui.group : 'shelf';
function results() {
  const el = $('#results'); if (!el) return;
  const fl = $('.flow'); if (fl) { const hide = !!ui.q || document.activeElement?.id === 'q' && fl.hidden; fl.hidden = hide; $('.top').classList.toggle('led', !hide); }
  if (ui.tab === 'library' && ui.kind === 'tool') { const c = $('#count'); if (c) c.textContent = ready ? TL.count() : dead || 'Opening the library…'; el.innerHTML = ready ? TL.results(ui.q) : ''; return; }
  if (ui.tab === 'library' && ui.kind === 'museum') { const c = $('#count'); if (c) c.textContent = ready ? MU.count() : dead || 'Opening the library…'; el.innerHTML = ready ? MU.results(ui.q) : ''; return; }
  const lib = ui.tab === 'library', own = books.filter(b => !b.want && (!lib || inKind(b))), wish = books.filter(b => b.want), lent = own.filter(b => b.loan);
  const c = $('#count'); if (c) c.textContent = !ready ? (dead || 'Opening the library…') : ui.tab === 'wish' ? `${wish.length} on the wish list` : ui.tab === 'lent' ? `${lent.length + TL.lent().length} lent out` : `${count(own.length)}${lent.length ? `, ${lent.length} lent out` : ''}`;
  if (!ready) { el.innerHTML = ''; return; }
  if (ui.tab === 'library' && !own.length) {
    el.innerHTML = `<div class="empty"><div class="case" aria-hidden="true">${[[34,150,0],[46,176,1],[30,140,3],[40,164,2],[52,172,6],[32,146,4]].map(([w, t, i]) => `<div class="slot"><span class="spine" style="--w:${w}px;--t:${t}px;--c:${CLOTH[i][0]};--k:${CLOTH[i][1]}"></span></div>`).join('')}</div><h2>${ui.kind === 'game' ? 'Bring out the games' : ui.kind === 'thesis' ? 'Add your first thesis' : 'Fill your first shelf'}</h2><p>${ui.kind === 'thesis' ? 'Photograph the front and the page with the DOI or ISBN. The app looks up the abstract, the supervisors and the full text.' : ui.kind === 'game' ? 'Photograph the stack of boxes and the names are read from the sides. Then you can pick one by players and time.' : 'Photograph one shelf at a time and the titles are read from the spines. You check the list before anything is saved.'}</p><button class="btn" data-a="add">${ico.cam}Add ${ui.kind === 'thesis' ? 'a thesis' : ui.kind + 's'}</button></div>`; return;
  }
  let list = (ui.tab === 'wish' ? wish : ui.tab === 'lent' ? lent : own).filter(match).sort(ui.tab === 'lent' ? (a, b) => (a.loan.due || '9').localeCompare(b.loan.due || '9') : order);
  const gone = ui.tab === 'lent' ? TL.lent().filter(x => words(ui.q).split(' ').every(w => words(x.name + ' ' + x.loan.to).includes(w))).map(TL.loanLine).join('') : '';
  if (!list.length && gone) { el.innerHTML = `<div>${gone}</div>`; return; }
  if (!list.length) { el.innerHTML = `<p class="soft">${ui.q || Object.values(ui.f).some(Boolean) ? 'Nothing matches. ' + (lib && ui.q && wish.some(match) ? 'There is a match on the wish list.' : lib && ui.q && books.some(b => !b.want && !inKind(b) && match(b)) ? `There is a match under ${NAMES[books.find(b => !b.want && !inKind(b) && match(b)).kind || 'book']}.` : 'Try fewer words or clear the filters.') : ui.tab === 'wish' ? 'Nothing here yet. Add a book or game and tick “Put on the wish list”.' : 'Everything is at home. To lend a book or game, open it and choose “Lend”.'}</p>`; return; }
  const total = list.length, cap = 300; if (!all) list = list.slice(0, cap);
  let html;
  if (ui.tab !== 'library') html = `<div>${list.map(line).join('')}${gone}</div>`;
  else {
    const by = groupBy(), key = b => by === 'uni' ? b.thesis?.uni || 'No university yet' : by === 'field' ? b.thesis?.field || 'No field yet' : by === 'year' ? b.year || 'No year yet' : by === 'shelf' ? shelfName(b.shelf) || 'No shelf yet' : by === 'author' ? (fold(last(b.authors))[0] || '?').toUpperCase() : b[by] || (by === 'genre' ? 'No genre yet' : 'No language yet');
    const m = new Map(); if (by === 'shelf') shelves().forEach(s => m.set(s.name, [])); 
    for (const b of list) { const k = key(b); m.has(k) || m.set(k, []); m.get(k).push(b); }
    let g = [...m].filter(x => x[1].length); if (by !== 'shelf') g.sort((a, b) => by === 'year' ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0]));
    html = g.map(([k, l]) => `<section class="grp"><h2>${h(k)} <span class="soft">${l.length}</span></h2>${k === 'No shelf yet' ? '<button class="btn second toshelf" data-a="place">Put these on a shelf</button>' : ''}${ui.kind === 'game' && l.some(b => G.why(b, ui.f, ui.q)) ? l.map(line).join('') : ui.look === 'spines' ? `<div class="case">${ui.kind === 'game' ? boxes(l) : l.map(spine).join('')}</div>` : ui.look === 'covers' ? `<div class="wall">${l.map(front).join('')}</div>` : l.map(line).join('')}</section>`).join('');
  }
  el.innerHTML = html + (total > list.length ? `<button class="btn second" data-a="all">Show all ${total}</button>` : '');
}
const LINES = '<svg viewBox="0 0 32 24" style="width:32px" aria-hidden="true"><path d="M2 6h28M2 17h18"/></svg>', LOOK = '/family-recipes/look/';
// The covers you can leaf through: another set every day. They move on by themselves until you touch them.
let flow = {i: 0, held: false, t: 0, xs: []};
function flowBooks() {
  const n = Math.floor(Date.now() / 864e5), mix = b => { let x = n; for (const c of b.id) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
  return books.filter(b => !b.want && inKind(b) && pic(b)).sort((a, b) => String(b.cover).startsWith('photo:') - String(a.cover).startsWith('photo:') || mix(a) - mix(b)).slice(0, 12);
}
function flowAt() {
  const n = flow.xs.length, b = flow.xs[flow.i], el = $('.flow'); if (!el || !b) return;
  $$('.flow .cf').forEach((c, k) => { let d = k - flow.i; if (d > n / 2) d -= n; if (d < -n / 2) d += n; const a = Math.abs(d), s = Math.sign(d); c.style.zIndex = 20 - a; c.style.opacity = a > 2 ? 0 : 1; c.style.visibility = a > 3 ? 'hidden' : ''; c.tabIndex = d ? -1 : 0;
    c.style.transform = d ? `translate(-50%,-100%) translateX(${s * (62 + (a - 1) * 21)}%) translateZ(${-100 * a}px) rotateY(${-s * 46}deg)` : 'translate(-50%,-100%) translateZ(50px)'; });
  const t = $('#cfname'); t.innerHTML = `<div class="say"><b>${h(short(b))}</b><span>${h(isGame(b) ? play(b) : b.authors)}</span></div>`;
}
function flowGo(n, own) { if (own) flow.held = true; const N = flow.xs.length; if (!N) return; flow.i = (n + N) % N; flowAt(); }
function flowStart() {
  clearInterval(flow.t); const el = $('.flow'); if (!el) return; flow.i = Math.min(flow.i, flow.xs.length - 1); flowAt(); let x = null, moved = false;
  el.addEventListener('pointerdown', e => { x = e.clientX; moved = false; }); el.addEventListener('pointerup', e => { if (x == null) return; const d = e.clientX - x; x = null; if (Math.abs(d) > 34) { moved = true; flowGo(flow.i + (d < 0 ? 1 : -1), true); } });
  el.addEventListener('click', e => { const c = e.target.closest('.cf'); if (!c) return; e.stopPropagation(); if (moved) return; const k = +c.dataset.k; if (k === flow.i) go({v: 'book', id: flow.xs[k].id}); else flowGo(k, true); });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) flow.t = setInterval(() => { if (!el.isConnected) return clearInterval(flow.t); if (!flow.held && !document.hidden && scrollY < 200 && !document.querySelector('family-apps')) flowGo(flow.i + 1); }, 4500);
}
function drawHome() {
  const n = Object.values(ui.f).filter(Boolean).length, lib = ui.tab === 'library'; flow.xs = lib && ready ? flowBooks() : []; const tl = lib && ui.kind === 'tool', mu = lib && ui.kind === 'museum', led = !tl && flow.xs.length > 2;
  const sel = (id, k, t, o) => `<label class="f">${t}<select id="${id}" data-f="${k}">${opts(o, ui.f[k], 'Any')}</select></label>`;
  app.innerHTML = `<header class="top${led ? ' led' : tl ? ' led tled' : ''}"><div class="wrap"><div class="row line">${window.FamilyApps ? `<button class="icon" data-a="apps" aria-label="Our apps">${LINES}</button>` : '<span></span>'}<button class="icon" data-a="settings" aria-label="Shelves and settings">${ico.gear}</button></div><h1>${lib ? 'Our Library' : ui.tab === 'lent' ? 'Lent Out' : 'Wish List'}</h1></div>${tl ? TL.hero() : ''}
  ${led ? `<div class="flow" role="group" aria-label="Covers from our shelves"><div class="stage">${flow.xs.map((b, k) => `<button class="cf" data-k="${k}" aria-label="${h(b.title)}">${pic(b).replace(' loading="lazy"', ' draggable="false"')}</button>`).join('')}</div><div class="cfrow"><button class="icon" data-a="flow" data-d="-1" aria-label="Previous cover">${I('<path d="M15 4.500 7.500 12l7.500 7.500"/>')}</button><div id="cfname" aria-live="off"></div><button class="icon" data-a="flow" data-d="1" aria-label="Next cover">${I('<path d="M9 4.500 16.500 12 9 19.500"/>')}</button></div></div>` : ''}
  <div class="wrap">${lib ? `<div class="kinds">${Object.entries(NAMES).map(([k, t]) => `<button data-a="kind" data-v="${k}" aria-pressed="${ui.kind === k}">${t}</button>`).join('')}</div>` : ''}
  <div class="search">${ico.find}<input id="q" type="search" value="${h(ui.q)}" placeholder="${tl ? 'Drill, 4 x 16, attic…' : mu ? 'Samsung, 2008, phone…' : lib && ui.kind === 'game' ? 'Game or shelf…' : lib && ui.kind === 'thesis' ? 'Title, author, topic…' : 'Title, author, shelf…'}" aria-label="Search the library" autocomplete="off"></div><p id="count" role="status"></p></div></header>
  <main class="wrap">${tl || mu ? '' : lib && ready && partial().length ? `<button class="tofix" data-a="missing"><span><b>${partial().length}</b> incomplete</span><span class="soft">${ui.kind === 'game' ? 'Cover, players, time…' : 'Cover, pages, year…'}</span>${I('<path d="M9 4.500 16.500 12 9 19.500"/>')}</button>` : ''}${lib && !tl && !mu ? `<div class="tools"><button data-a="look" data-v="spines" aria-pressed="${ui.look === 'spines'}">Shelves</button><button data-a="look" data-v="covers" aria-pressed="${ui.look === 'covers'}">Covers</button><button data-a="look" data-v="list" aria-pressed="${ui.look === 'list'}">List</button>${ui.kind === 'game' ? '' : `<select id="group" aria-label="Group by">${opts(GROUPS[ui.kind], groupBy())}</select><button data-a="filters" aria-expanded="${ui.open}" aria-pressed="${n > 0}">Filter${n ? ` (${n})` : ''}</button>`}${n ? '<button data-a="clear">Clear</button>' : ''}</div>
  ${lib && ready && ui.kind !== 'game' ? Q.strip() : ''}${ui.kind === 'game' && ready ? G.strip() : ''}${ui.kind === 'game' ? `<div class="filters">${sel('g1', 'players', 'Players', [1, 2, 3, 4, 5, 6, 7, 8, 10].map(x => [String(x), x === 1 ? '1 player' : x + ' players']))}${sel('g2', 'time', 'Time', [['20', 'Up to 20 min'], ['45', 'Up to 45 min'], ['60', 'Up to 1 hour'], ['120', 'Up to 2 hours']])}${sel('g3', 'age', 'Youngest player', [4, 6, 8, 10, 12, 14].map(x => [String(x), 'Age ' + x]))}${G.filters(ui.f)}</div>` : ui.open ? `<div class="filters">${sel('f1', 'read', 'Reading', people().flatMap(p => [['reading:' + p.id, p.name + ' is reading'], ['read:' + p.id, p.name + ' has read'], ['un:' + p.id, p.name + ' has not read']]))}${ui.kind === 'thesis' ? sel('f2', 'uni', 'University', [...new Set(books.filter(isThesis).map(b => b.thesis?.uni).filter(Boolean))].sort()) : sel('f2', 'genre', 'Genre', uniq('genre'))}${sel('f3', 'language', 'Language', uniq('language'))}${sel('f4', 'owner', 'Belongs to', people().map(p => [p.id, p.name]))}</div>` : ''}` : ''}<div id="results"></div></main>
  <nav class="tabs"><div>${[['library','Library','shelf'],['lent','Lent out','lent'],tl ? ['wish','To buy','bag','toolbuy'] : ['wish','Wish list','wish']].map(([k, t, i, a]) => `<button data-a="${a || 'tab'}" data-v="${k}"${ui.tab === k ? ' aria-current="page"' : ''}>${ico[i]}${t}</button>`).join('')}<button class="fab" data-a="add">${ico.plus}Add</button></div></nav>`;
  results(); flowStart(); const k = $('.top .kinds'), on = k?.querySelector('[aria-pressed=true]'); if (on) k.scrollLeft = on.offsetLeft - (k.clientWidth - on.offsetWidth) / 2;
}

/* ---- one book ---- */
function drawBook(id) {
  const b = byId(id); if (!b) { app.innerHTML = bar('Book') + '<main class="page"><p>This book is no longer in the library.</p></main>'; return; }
  const g = isGame(b), t = isThesis(b), T = b.thesis || {}, facts = t ? [['University', T.uni], ['Group', T.group], ['Supervisors', T.supervisors], ['Defended', T.defended ? day(T.defended) : b.year], ['Field', T.field], ['Topics', T.topics], ['Shelf', b.want ? '' : shelfName(b.shelf) || 'No shelf yet'], ['Belongs to', nameOf(b.owner)], ['We know the author', T.know], ['Language', b.language], ['Pages', b.pages || ''], ['ISBN', b.isbn], ['DOI', T.doi]].filter(x => x[1]) : [['Players', b.minP ? range(b).replace(/ players?/, '') : ''], ['Time', b.mins ? `About ${b.mins} minutes` : ''], ['Age', b.age ? `${b.age} and up` : ''], ['Type', b.game?.type || ''], ['Played', (l => l.length ? `${l.length} ${l.length === 1 ? 'time' : 'times'}, last on ${day(l[l.length - 1])}` : '')([...(b.played || []), ...(g ? G.rounds(b).map(r => r.day) : [])].sort())], ['Shelf', b.want ? '' : shelfName(b.shelf) || 'No shelf yet'], ['Belongs to', nameOf(b.owner)], ['Genre', b.genre], ['Language', b.language], ...(isFirst(b) ? [['Publisher', b.publisher], ['First published', b.year]] : [['Published', [b.publisher, b.year].filter(Boolean).join(', ')]]), ['Pages', b.pages || ''], ['ISBN', b.isbn]].filter(x => x[1]);
  app.innerHTML = bar(b.want ? 'Wish list' : isGame(b) ? 'Game' : t ? 'PhD thesis' : 'Book', `<button class="link" data-a="edit" style="padding:0 10px">Edit</button>`) + `<main class="page">
  <div class="book"><div class="cover${g ? ' lid' : ''}${pic(b) ? ' real' : ''}" style="${cloth(b)}" aria-hidden="true"><b>${h(b.title)}</b><i>${h(b.authors)}</i>${pic(b)}</div></div><div class="named"><div><h1>${h(b.title)}</h1><p style="margin-top:10px">${h(b.authors)}</p>${b.series ? `<p class="soft">${h(b.series)}${b.seriesNo ? ', book ' + h(b.seriesNo) : ''}</p>` : ''}</div></div>
  ${b.want ? `<button class="btn" data-a="got">We have it now</button>` : b.loan ? `<div class="panel"><p><b>Lent to ${h(b.loan.to)}</b><br><span class="${b.loan.due && b.loan.due < today() ? 'warn' : 'soft'}">Since ${day(b.loan.since)}${b.loan.due ? ', due back ' + day(b.loan.due) : ''}</span></p><button class="btn" data-a="returned">It is back home</button></div>`
    : lending ? `<form class="panel" id="lend"><label class="f">Lent to<input id="l-to" required maxlength="80" autocomplete="off"></label><div class="two"><label class="f">Lent on<input id="l-on" type="date" required value="${today()}"></label><label class="f">Due back (optional)<input id="l-due" type="date" min="${today()}"></label></div><button class="btn">Save loan</button></form>`
    : `<button class="btn second" data-a="lend">${ico.lent}Lend this ${noun(b)}</button>`}
  ${T.link || T.doi ? `<a class="btn" style="text-decoration:none" target="_blank" rel="noopener noreferrer" href="${h(T.link || 'https://doi.org/' + encodeURI(T.doi))}">${T.link ? 'Read the full thesis' : 'Open the thesis page'}</a>` : ''}
  ${g && !b.want ? S.noGames ? `<button class="btn" data-a="played">We played it today</button>` : `<button class="btn" data-a="round" data-id="${h(b.id)}">We played it</button>` : ''}
  ${photoBox(b)}
  <dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${h(v)}</dd>`).join('')}</dl>
  ${t && thin(b) || !g && !t && (!b.publisher || !b.year || !b.pages || !b.isbn || rank(b.summary, b.summaryFrom) < 2 || mixed(b)) ? `<button class="btn second" data-a="one">${ico.find}Look up what is missing</button>` : ''}
  ${g ? G.section(b) : ''}
  ${b.notes ? `<p class="notes panel">${h(b.notes)}</p>` : ''}
  ${b.summary ? `<section><h2 style="margin-bottom:8px">${t ? 'Abstract' : `About the ${noun(b)}`}</h2><p class="notes">${h(b.summary)}</p>${b.summaryFrom ? `<p class="soft">${h(SAID[b.summaryFrom] || b.summaryFrom)}</p>` : ''}</section>` : ''}
  ${g ? '' : K.section(b) + Q.section(b)}
  ${b.reviews ? `<section><h2 style="margin-bottom:8px">Reviews</h2><p class="notes">${h(b.reviews)}</p><p class="soft">From the back cover</p></section>` : ''}
  ${writers(b).map((w, i) => { const a = t ? null : home.authors?.[w], n = books.filter(x => x.id !== b.id && writers(x).includes(w)).length; return a?.about || n ? `<section><h2 style="margin-bottom:8px">${h(w)}</h2>${a?.about ? `<p class="notes">${h(a.about)}</p><p class="soft">${a.url ? `<a href="${h(a.url)}" target="_blank" rel="noopener">${h(a.from)}</a>` : h(SAID[a.from] || a.from)}</p>` : ''}<div style="display:flex;flex-wrap:wrap;gap:0 22px">${n ? `<button class="link" data-a="more" data-i="${i}">${n} more by this author</button>` : ''}${a?.about ? `<button class="link" data-a="wrong" data-i="${i}">Not the right person</button>` : ''}</div></section>` : ''; }).join('')}
  <section><h2 style="margin-bottom:12px">${g ? 'What we think of it' : 'Who has read it'}</h2>${people().map(p => { const r = b.readers?.[p.id] || {}, me = p.id === S.me, st = {reading: 'Reading', read: 'Read'}[r.s] || 'Not read';
    return `<div class="who"><div class="row"><b>${h(p.name)}</b>${me ? `<div class="stars">${[1, 2, 3, 4, 5].map(n => `<button class="${n <= (r.r || 0) ? 'on' : ''}" data-a="rate" data-n="${n}" aria-label="${n} ${n === 1 ? 'star' : 'stars'}" aria-pressed="${n === r.r}">${ico.star}</button>`).join('')}</div>` : `<span class="soft given">${g ? '' : st}${r.r ? `<span class="stars on" role="img" aria-label="${r.r} of 5 stars">${ico.star.repeat(r.r)}</span>` : g ? 'No stars yet' : ''}</span>`}</div>${me && !g ? `<div class="seg">${[['', 'Not read'], ['reading', 'Reading'], ['read', 'Read']].map(([v, t]) => `<button data-a="status" data-v="${v}" aria-pressed="${(r.s || '') === v}">${t}</button>`).join('')}</div>` : ''}</div>`; }).join('') }</section>
  ${b.loans?.length ? `<section><h3>Earlier loans</h3>${b.loans.slice().reverse().map(l => `<p class="soft">${h(l.to)}, ${day(l.since)} to ${day(l.back)}</p>`).join('')}</section>` : ''}
  ${b.genre === 'Cooking' ? `<p>Cooking from it? Keep the recipe in <a href="../">Our Recipes</a>.</p>` : ''}
  <button class="btn plain" data-a="remove">Remove from the library</button></main>`;
}

/* ---- photos of a book: each one saves itself, whatever screen is open by then ---- */
const thin = b => !b.summary || !b.thesis?.uni || !b.thesis?.supervisors || !b.thesis?.defended || !b.thesis?.doi; // what can still be looked up for a thesis
const RANK = {'the abstract': 3, 'the thesis': 3, 'the back cover': 3, 'Open Library': 2, 'Google Books': 2, 'Wikipedia': 2, 'your photo': 1, 'Written by Claude': 1};
const rank = (text, from) => !text ? 0 : from ? RANK[from] || 2 : 9;
const better = (text, from, oldText, oldFrom) => !!text && (rank(text, from) > rank(oldText, oldFrom) || (from === 'the back cover' && oldFrom === from));
const SAID = {'the box': 'From the box', 'the abstract': 'Abstract of the thesis, from OpenAlex', 'the thesis': 'Read from your photo', 'your photo': 'Short summary of the back cover', 'the back cover': 'Text from the back cover', 'Written by Claude': 'Short summary, written by Claude'};
const shots = {};                                            // book id -> {front, back}: what is happening, in words
const picker = Object.assign(document.createElement('input'), {type: 'file', accept: 'image/*', id: 'shot'}); picker.style.cssText = 'position:fixed;left:-99px;width:1px;opacity:0'; picker.tabIndex = -1; picker.setAttribute('aria-hidden', 'true'); document.body.append(picker);
let aim = null;                                              // the picker stays outside the screens, so a redraw cannot lose the photo
picker.addEventListener('change', () => { const f = picker.files[0], a = aim; picker.value = ''; if (f && a) shoot(a.id, a.side, f); });
const say = (id, side, m) => { (shots[id] ||= {})[side] = m; const el = $('#shots'); if (el && top()?.v === 'book' && top().id === id) { const b = byId(id); if (b) el.outerHTML = photoBox(b); } };
function photoBox(b) {
  const st = shots[b.id] || {}, busyNow = x => /…$/.test(x || ''), part = (side, label, done) => `<div class="shotrow"><button class="btn${done ? ' second' : ''}" data-a="shoot" data-side="${side}"${busyNow(st[side]) ? ' disabled' : ''}>${ico.cam}${label}</button>${st[side] ? `<p class="${/^Not/.test(st[side]) ? 'warn' : 'soft'}" role="status">${h(st[side])}</p>` : ''}</div>`;
  const own = String(b.cover).startsWith('photo:'), whole = rank(b.summary, b.summaryFrom) > 1, t = isThesis(b);
  if (b.cover && whole && !st.front && !st.back) return `<div id="shots" style="display:flex;flex-wrap:wrap;gap:0 22px"><button class="link" data-a="shoot" data-side="front">Change the cover photo</button>${isGame(b) ? '' : `<button class="link" data-a="shoot" data-side="back">Photo of ${t ? 'an inside page' : 'the back'}</button>`}</div>`;
  return `<section class="panel" id="shots"><p>${isGame(b) ? 'A photo of the box becomes the cover.' : `${own ? '' : 'Lay the book flat, with all four corners in the picture. The front becomes the cover. '}${t ? 'The inside page with the DOI, the title page or the summary fills in the details.' : 'The back gives the full text, the author and the ISBN.'}`} Photos are saved straight away.</p>${part('front', b.cover ? 'New photo of the front' : isGame(b) ? 'Photo of the box' : 'Photo of the front', b.cover)}${isGame(b) ? '' : part('back', t ? 'Photo of an inside page' : b.reviews || b.summaryFrom === 'the back cover' ? 'Photo of the back again' : 'Photo of the back', b.reviews || b.summaryFrom === 'the back cover')}${st.file ? '<button class="link" data-a="corners">Adjust the edges of the cover</button>' : ''}</section>`;
}
// What a back cover adds to a book that is already there.
async function fromBack(b, x) {
  if (!x) return []; const from = x.full ? 'the back cover' : 'your photo', y = tidy({...x, summaryFrom: from}), add = {}, got = [];
  for (const [f, n] of [['authors', 'author'], ['isbn', 'ISBN'], ['publisher', 'publisher'], ['year', 'year'], ['series', 'series']]) if (!b[f] && y[f]) { add[f] = y[f]; got.push(n); }
  if (better(y.summary, from, b.summary, b.summaryFrom)) { add.summary = y.summary; add.summaryFrom = from; got.unshift(x.full ? 'the full text' : 'summary'); }
  if (y.reviews) { add.reviews = y.reviews; got.push('reviews'); if (!y.summary && b.summaryFrom === 'the back cover') add.summary = add.summaryFrom = ''; } // a back with only reviews: the description comes from the catalogue
  if (Object.keys(add).length) await S.change(b.id, add);
  const w = writers({...b, ...add})[0], a = home.authors?.[w], about = long(x.aboutAuthor); if (w && better(about, from, a?.about, a?.from)) { await S.author(w, {about, from}); got.push('about the author'); }
  return got;
}
const FIRST = 'The year is when the book first came out; your copy may be newer.', isFirst = b => String(b.notes || '').includes(FIRST);
const NOTE = 'Edition details looked up online; they may differ from your copy.';
// Looks up what is still missing for one book, and swaps short summaries for a full text when there is one.
const mixed = b => !S.noReviews && b.summaryFrom === 'the back cover' && !b.reviews && /["“”„«]/.test(b.summary);
// A back cover saved before reviews had their own heading: divide the text. Only when no words get lost.
async function divide(b) {
  let x; try { x = await S.split(b.summary); } catch { return false; } const y = tidy(x || {}), len = v => v.replace(/[^\p{L}\p{N}]/gu, '').length;
  if (!y.reviews || Math.abs(len(y.summary + y.reviews) - len(b.summary)) > len(b.summary) * .03) return false;
  const add = {summary: y.summary, summaryFrom: y.summary ? b.summaryFrom : '', reviews: y.reviews}; await S.change(b.id, add); Object.assign(b, add); return true;
}
// Adds what is still empty for a thesis, from a photo or a look-up. Returns the names of what was added.
const TNAMES = {uni: 'university', group: 'group', defended: 'defence date', supervisors: 'supervisors', doi: 'DOI', link: 'full text', field: 'field', topics: 'topics'};
const asThesis = x => { x = x || {}; const y = tidy({...x, kind: 'thesis', summaryFrom: x.summaryFrom || 'the thesis', thesis: {...(x.thesis || {}), ...Object.fromEntries(Object.keys(TNAMES).filter(k => x[k]).map(k => [k, x[k]]))}}); if (!y.year && y.thesis.defended) y.year = y.thesis.defended.slice(0, 4); return y; };
function mergeThesis(b, x) {
  const y = asThesis(x), add = {}, got = [], T = {...(b.thesis || {})};
  for (const [f, n] of [['title', 'title'], ['authors', 'author'], ['year', 'year'], ['pages', 'pages'], ['isbn', 'ISBN'], ['language', 'language']]) if (!b[f] && y[f]) { add[f] = y[f]; got.push(n); }
  if (y.summary && !b.summary) { add.summary = y.summary; add.summaryFrom = y.summaryFrom; got.push('abstract'); }
  let more = false; for (const k in TNAMES) if (!T[k] && y.thesis[k]) { T[k] = y.thesis[k]; got.push(TNAMES[k]); more = true; } if (more) add.thesis = T;
  return {add, got};
}
async function fillThesis(b, x) { const {add, got} = mergeThesis(b, x); if (Object.keys(add).length) await S.change(b.id, add); return got; }
// First the thesis registers, then a web search for the supervisors and the defence date. say tells what is happening.
async function findThesis(b, say = () => {}) {
  let x = {...b, thesis: {...(b.thesis || {})}}, got = [], why = ''; const take = y => { const m = mergeThesis(x, y); x = {...x, ...m.add}; got.push(...m.got); };
  say('Looking in the thesis registers…'); try { const y = await Find.thesis({title: x.title, authors: x.authors, doi: x.thesis.doi}); if (y) take(y); } catch (e) { why = e.message; }
  if (x.title && (!x.thesis.supervisors || !x.thesis.defended || !x.thesis.uni)) { say('Looking up the supervisors and the defence date…'); const r = await S.findThesis({title: x.title, authors: x.authors, uni: x.thesis.uni || '', doi: x.thesis.doi || '', isbn: x.isbn || ''}); if (r.details) take({...r.details, summary: ''}); if (r.why) why = r.why; }
  got.why = why; return {x, got};
}
async function enrich(b) {
  if (isThesis(b)) { const {x, got} = await findThesis(b), add = {}; for (const f of ['title', 'authors', 'year', 'pages', 'isbn', 'language', 'summary', 'summaryFrom']) if (!b[f] && x[f]) add[f] = x[f]; if (got.some(g => Object.values(TNAMES).includes(g))) add.thesis = cleanThesis(x.thesis); if (Object.keys(add).length) await S.change(b.id, add); return got; }
  if (!b || isGame(b)) return []; const parted = mixed(b) && await divide(b); const x = await Find.details({...b, isbn: isbnOk(b.isbn)}, S.online), y = tidy(x), add = {}, got = [];
  for (const [f, n] of [['publisher', 'publisher'], ['year', 'year'], ['pages', 'pages'], ['isbn', 'ISBN'], ['language', 'language'], ['series', 'series'], ['cover', 'cover']]) if (!b[f] && y[f]) { add[f] = y[f]; got.push(n); }
  if (better(y.summary, y.summaryFrom, b.summary, b.summaryFrom)) { add.summary = y.summary; add.summaryFrom = y.summaryFrom; got.push('summary'); }
  if (parted) got.push('reviews');
  if (x.first && add.year) add.notes = [b.notes, FIRST].filter(Boolean).join('\n');
  if (!x.sure && ['pages', 'isbn', ...(x.first ? [] : ['year'])].some(f => add[f]) && !String(b.notes).includes(NOTE)) add.notes = [add.notes || b.notes, NOTE].filter(Boolean).join('\n');
  if (Object.keys(add).length) await S.change(b.id, add);
  got.why = x.why; return got;
}
async function shoot(id, side, file) {
  try {
    if (side === 'front') { say(id, side, 'Saving the cover…'); shots[id].file = file; const c = await S.addCover(file); shots[id].corners = c.corners; await S.change(id, {cover: c.cover}); say(id, side, c.corners ? 'Cover saved.' : 'Saved with the whole photo, because the edges were not found. You can set them below.'); }
    else {
      if (isThesis(byId(id))) { say(id, side, 'Reading the page…'); const got = await fillThesis(byId(id), await S.readThesis(await pages([file]))); say(id, side, got.length ? `Saved: ${got.join(', ')}. Looking up the rest…` : 'Looking it up…'); await refresh(); const more = await enrich(byId(id)).catch(() => []); say(id, side, [...got, ...more].length ? `Saved: ${[...new Set([...got, ...more])].join(', ')}.` : 'Nothing new could be read. Try closer and with less shine.'); return await refresh(); }
      say(id, side, 'Reading the back…'); const x = (await S.readPhoto(await tiles(file)))[0], b = byId(id); if (!b) return;
      const got = await fromBack(b, x);
      say(id, side, got.length ? `Saved from the back: ${got.join(', ')}. Looking up the rest…` : 'Nothing could be read. Try closer and with less shine.');
      if (got.length) { await refresh(); const more = await enrich(byId(id)).catch(() => []); say(id, side, `Saved from the back: ${got.join(', ')}.${more.length ? ` Found online: ${more.join(', ')}.` : ''}${/\[unreadable\]/.test((byId(id)?.summary || '') + (byId(id)?.reviews || '')) ? ' Some words were hidden by shine, shown as [unreadable]. A new photo or Edit fixes that.' : ''}`); }
    }
    await refresh();
  } catch (e) { say(id, side, 'Not saved. ' + e.message); }
}

/* ---- set the edges of a cover by hand ---- */
let crop = null;
function drawCorners(id) {
  const st = shots[id]; if (!st?.file) { stack.pop(); return draw(); }
  if (crop?.id !== id) { if (crop) URL.revokeObjectURL(crop.url); crop = {id, url: URL.createObjectURL(st.file), c: (st.corners || [[.12, .08], [.88, .08], [.88, .92], [.12, .92]]).map(p => [...p])}; }
  app.innerHTML = bar('Edges of the cover') + `<main class="page"><p>Drag the four dots to the corners of the cover.</p><div class="crop"><img src="${crop.url}" alt="Your photo of the cover"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon/></svg>${['Top left', 'Top right', 'Bottom right', 'Bottom left'].map((n, i) => `<button class="dot" data-i="${i}" aria-label="${n} corner. Use the arrow keys to move it."></button>`).join('')}</div><div class="foot"><button class="btn" data-a="usecorners">Use these edges</button></div></main>`;
  const box = $('.crop'), place = () => { $('polygon', box).setAttribute('points', crop.c.map(([x, y]) => x * 100 + ',' + y * 100).join(' ')); $$('.dot', box).forEach((d, i) => { d.style.left = crop.c[i][0] * 100 + '%'; d.style.top = crop.c[i][1] * 100 + '%'; }); $('.foot .btn').disabled = !S.good(crop.c); };
  const lim = v => Math.min(1, Math.max(0, v));
  $$('.dot', box).forEach((d, i) => {
    d.onpointerdown = e => { d.setPointerCapture(e.pointerId); const R = box.getBoundingClientRect(), ox = e.clientX - R.left - crop.c[i][0] * R.width, oy = e.clientY - R.top - crop.c[i][1] * R.height; d.onpointermove = m => { const Q = box.getBoundingClientRect(); crop.c[i] = [lim((m.clientX - Q.left - ox) / Q.width), lim((m.clientY - Q.top - oy) / Q.height)]; place(); }; d.onpointerup = d.onpointercancel = () => { d.onpointermove = null; }; e.preventDefault(); };
    d.onkeydown = e => { const m = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key]; if (m) { e.preventDefault(); crop.c[i] = [lim(crop.c[i][0] + m[0] * .004), lim(crop.c[i][1] + m[1] * .004)]; place(); } };
  });
  place();
}

/* ---- edit ---- */
function drawEdit() {
  const b = draft, g = isGame(b), t = isThesis(b), T = b.thesis ||= {}, j = (k, l, x = '') => `<label class="f">${l}<input id="e-${k}" data-th="${k}" value="${h(T[k] || '')}" ${x}></label>`, i = (k, t, x = '') => `<label class="f">${t}<input id="e-${k}" data-d="${k}" value="${h(b[k] || '')}" ${x}></label>`;
  app.innerHTML = bar((b.id ? 'Edit ' : 'New ') + noun(b)) + `<form class="page" id="edit" autocomplete="off">
  ${t && S.noTheses ? `<p class="warn">${NEED_THESES}</p>` : ''}${b.source ? `<p class="soft">${h(b.source)}</p>` : ''}<p class="warn" id="dup"></p>
  ${b.id ? '' : `<div class="panel shots"><span class="mini" id="e-pic" style="${cloth(b)}">${pic(b)}</span><div><p class="soft" id="e-shot" role="status">${b.cover ? 'Take a new photo to change the cover.' : 'The front becomes the cover.'}${g ? '' : t ? ' An inside page with the DOI fills in the rest.' : ' The back fills in the summary, the author and the ISBN.'}</p><div style="display:flex;flex-wrap:wrap;gap:0 22px"><label class="link shot">${ico.cam}Photo of the front<input id="e-cover" type="file" accept="image/*" style="position:absolute;opacity:0;width:1px;min-height:1px;height:1px;padding:0"></label>${g ? '' : `<label class="link shot">${ico.cam}Photo of ${t ? 'an inside page' : 'the back'}<input id="e-back" type="file" accept="image/*" style="position:absolute;opacity:0;width:1px;min-height:1px;height:1px;padding:0"></label>`}</div></div></div>`}
  <label class="f">Kind<select id="e-kind" data-d="kind">${opts(KINDS, b.kind)}</select></label>${i('title', g ? 'Name of the game' : 'Title', 'required maxlength="200"')}${g ? '' : i('authors', 'Author', 'maxlength="200"')}
  ${g ? `<div class="two">${i('minP', 'Fewest players', 'inputmode="numeric" maxlength="2"')}${i('maxP', 'Most players', 'inputmode="numeric" maxlength="2"')}</div><div class="two">${i('mins', 'Minutes to play', 'inputmode="numeric" maxlength="3"')}${i('age', 'Youngest age', 'inputmode="numeric" maxlength="2"')}</div>${G.form(b)}` : ''}
  <button type="button" class="btn second" data-a="lookup">${ico.find}Find the missing details</button>
  <label class="row" style="justify-content:flex-start"><input type="checkbox" id="e-want" data-d="want"${b.want ? ' checked' : ''}>Put on the wish list</label>
  <div class="two"><label class="f">Shelf<select id="e-shelf" data-d="shelf">${shelfOpts(b.shelf)}</select></label><label class="f">Belongs to<select id="e-owner" data-d="owner">${opts(people().map(p => [p.id, p.name]), b.owner, 'Everyone')}</select></label></div>
  ${t ? `${j('uni', 'University', 'list="unis" maxlength="200"')}<datalist id="unis">${opts([...new Set(books.map(x => x.thesis?.uni).filter(Boolean))])}</datalist>${j('group', 'Group or department', 'maxlength="200"')}${j('supervisors', 'Supervisors', 'maxlength="400"')}
  <div class="two">${j('defended', 'Defended on', 'type="date"')}${i('year', 'Year', 'inputmode="numeric" maxlength="4"')}</div>
  <div class="two">${j('doi', 'DOI', 'maxlength="200" placeholder="10.…" autocapitalize="none"')}${i('isbn', 'ISBN', 'inputmode="text" maxlength="20"')}</div>
  <div class="two">${j('field', 'Field', 'maxlength="200"')}${i('language', 'Language', 'maxlength="40"')}</div>${j('topics', 'Topics', 'maxlength="400"')}
  ${j('link', 'Link to the full text', 'type="url" maxlength="500" placeholder="https://…"')}<div class="two">${i('pages', 'Pages', 'inputmode="numeric" maxlength="4"')}${j('know', 'How we know the author', 'maxlength="200"')}</div>` : g ? '' : `<div class="two"><label class="f">Genre<select id="e-genre" data-d="genre">${opts(GENRES, b.genre, 'None')}</select></label>${i('language', 'Language', 'list="langs" maxlength="40"')}</div><datalist id="langs">${opts([...new Set(['English', 'Dutch', ...uniq('language')])])}</datalist>
  <div class="two">${i('series', 'Series', 'maxlength="200"')}${i('seriesNo', 'Number in series', 'inputmode="decimal" maxlength="10"')}</div>
  <div class="two">${i('publisher', 'Publisher', 'maxlength="200"')}${i('year', 'Year', 'inputmode="numeric" maxlength="4"')}</div>
  <div class="two">${i('isbn', 'ISBN', 'inputmode="text" maxlength="20"')}${i('pages', 'Pages', 'inputmode="numeric" maxlength="4"')}</div>`}
  <label class="f">${t ? 'Abstract' : 'Summary'}<textarea id="e-summary" data-d="summary" maxlength="${t ? 7900 : 3900}">${h(b.summary || '')}</textarea></label>${g || t || S.noReviews ? '' : `
  <label class="f">Reviews<textarea id="e-reviews" data-d="reviews" maxlength="5900">${h(b.reviews || '')}</textarea></label>`}
  ${g ? G.form2(b) : ''}<label class="f">Notes<textarea id="e-notes" data-d="notes" maxlength="3000">${h(b.notes)}</textarea></label>
  <div class="foot"><button class="btn">Save ${noun(b)}</button></div></form>`;
  dup();
}
function dup() { const el = $('#dup'); if (el) { const t = twin(draft, draft.id); el.textContent = t ? (t.want ? 'This one is already on the wish list.' : `You already have this one${shelfName(t.shelf) ? ', on ' + shelfName(t.shelf) : ''}.`) : ''; el.hidden = !t; } }

/* ---- add ---- */
const ownThesis = () => ui.kind === 'thesis' && !busy ? `
  <section class="panel lead"><h2>One thesis, step by step</h2><p>Photograph the front, and the inside page with the DOI or ISBN. The app looks up the abstract, the supervisors and the full text.</p><button class="btn" data-a="guide">Start</button></section>
  <form class="panel" id="typed"><h2>No photos?</h2><label class="f">Type the DOI or the full title<textarea id="paste" placeholder="10.1234/56789">${h(ui.paste || '')}</textarea></label><button class="btn second">Look it up</button></form>
  <button class="btn second" data-a="hand">${ico.plus}Fill in one by hand</button>` : '';
function drawAdd() {
  const mine = ownThesis(); if (mine) { app.innerHTML = bar('Add a PhD thesis') + `<main class="page">${S.noTheses ? `<p class="warn">${NEED_THESES}</p>` : ''}${mine}</main>`; return; }
  app.innerHTML = bar('Add books or games') + `<main class="page">${busy ? `<div class="panel" role="status"><h2>${h(busy.t)}</h2><p class="soft">This can take up to a minute. Keep the library open.</p><button class="btn second" data-a="stop">Stop</button></div>` : `
  <section class="panel lead"><h2>${ui.kind === 'game' ? 'One game, up to 5 photos' : 'One book, step by step'}</h2><p>${ui.kind === 'game' ? 'Add the front, the back, what is inside and the rules. The app reads them together, after you have added them all.' : 'Photograph the front and the back. The app reads the title, the author, the summary and the reviews.'}</p><button class="btn" data-a="guide">${ui.kind === 'game' ? 'Add photos' : 'Start'}</button></section>
  <section class="panel"><h2>A whole shelf</h2><p>Take one shelf or stack at a time, close and straight on, with the titles readable. Books and games may be mixed. A front cover works too, and so does front and back: choose both photos, front first.</p><label class="btn">${ico.cam}Take or choose photos<input id="photo" type="file" accept="image/*" multiple style="position:absolute;opacity:0;width:1px;min-height:1px;height:1px;padding:0"></label></section>
  <form class="panel" id="typed"><h2>Type or paste</h2><label class="f">An ISBN, or titles with one book or game per line<textarea id="paste" placeholder="9780141439518&#10;or&#10;Things Fall Apart - Chinua Achebe">${h(ui.paste || '')}</textarea></label><button class="btn second">Continue</button></form>
  <button class="btn second" data-a="hand">${ico.plus}Fill in one by hand</button>`}</main>`;
}
// One card per step: front, back, check.
function guide() {
  if (ui.kind === 'thesis') return guideThesis(); if (ui.kind === 'game') return does.tray({});
  const files = [], own = books.filter(b => String(b.cover).startsWith('photo:') && pic(b))[0], haze = LOOK + 'table.jpg?v=a80410';
  const shots = [{title: 'Photograph the front', whole: true, img: own ? S.coverLink(own.cover) : '', sample: true, todo: ['Lay it flat, near a window', 'Fill the frame with the cover', 'Take the photo'], ask: {label: 'Take or choose a photo', again: 'Take it again', file: f => { files[0] = f; }}},
    {title: 'Photograph the back', whole: true, img: '', todo: ['Turn the book over', 'Hold your phone straight above it', 'Take the photo'], ask: {label: 'Take or choose a photo', again: 'Take it again', file: f => { files[1] = f; }}, skip: 'Go on without the back'},
    {title: 'Check and save', img: haze, todo: ['Wait while the photos are read, up to a minute', 'Check the title and the author', 'Choose the shelf, then tap Add'], next: 'Read my photos'}];
  Steps.open({name: 'Add a book', haze, steps: shots, done: () => { const f = files.filter(Boolean); if (f.length) readPhotos(f); }});
}
function guideThesis() {
  const files = [], haze = LOOK + 'table.jpg?v=a80410';
  Steps.open({name: 'Add a thesis', haze, steps: [
    {title: 'Photograph the front', whole: true, todo: ['Lay it flat, near a window', 'Get all four corners in the picture', 'Take the photo'], ask: {label: 'Take or choose a photo', again: 'Take it again', file: f => { files[0] = f; }}},
    {title: 'Photograph one page inside', whole: true, todo: ['Find the page with the DOI or ISBN, often one of the first pages', 'No such page? Take the title page', 'Hold your phone straight above it'], ask: {label: 'Take or choose a photo', again: 'Take it again', file: f => { files[1] = f; }}, skip: 'Go on without it'},
    {title: 'Check and save', img: haze, todo: ['Wait while the thesis is looked up, up to a minute', 'Check what was found', 'Choose the shelf, then tap Save'], next: 'Look it up'}], done: () => { if (files.some(Boolean)) newThesis(files); }});
}
// Up to five photos of one game are collected first. Nothing is read until the button is tapped.
const MOST = 5, ANGLES = ['The front of the box', 'The back of the box', 'What is inside', 'The rules', 'Anything else'];
let tray = {id: '', shots: []};                              // {file, url}; the first one becomes the cover of a new game
const emptyTray = id => { for (const x of tray.shots) URL.revokeObjectURL(x.url); tray = {id, shots: []}; };
function drawTray() {
  const n = tray.shots.length, b = tray.id && byId(tray.id);
  app.innerHTML = bar(b ? 'More photos' : 'Add a game') + `<main class="page tray">${b ? `<h2>${h(b.title)}</h2>` : ''}<p>Add up to ${MOST} photos of the same game. They are read together when you tap the button below.</p>
  <p class="soft" role="status">${n} of ${MOST} photos</p>
  <ul class="shotgrid">${tray.shots.map((x, i) => `<li><img src="${h(x.url)}" alt="Photo ${i + 1}">${b ? '' : i ? `<button class="link" data-a="trayfirst" data-i="${i}">Use as cover</button>` : '<b>Cover</b>'}<button class="icon out" data-a="traydrop" data-i="${i}" aria-label="Remove photo ${i + 1}">${I('<path d="M6 6l12 12M18 6 6 18"/>')}</button></li>`).join('')}${n < MOST ? `<li><label class="addshot">${ico.cam}<b>${n ? 'Add another photo' : 'Take or choose photos'}</b><span class="soft">${n || !b ? ANGLES[b ? Math.min(n + 1, 4) : n] : ANGLES[1]}</span><input id="trayphotos" type="file" accept="image/*" multiple></label></li>` : ''}</ul>
  <div class="foot"><button class="btn" data-a="trayread"${n ? '' : ' disabled'}>${n ? `Read ${n === 1 ? 'this photo' : `these ${n} photos`}` : 'Add a photo first'}</button></div></main>`;
}
async function newGame(files) {
  const job = {stopped: false}, tell = t => { busy = {t, job}; redrawAdd(); }; let b = {...blank(), kind: 'game', game: {}}, err = ''; tell('Reading your photos…');
  const cover = files[0] ? S.addCover(files[0]).catch(e => { err = 'The cover was not saved: ' + e.message; return null; }) : null;
  try { b = {...b, ...G.merge(b, await S.readBox(await pages(files))).add}; } catch (e) { if (job.stopped) return redrawAdd(); busy = null; const back = () => { stack = [{v: 'add'}, {v: 'tray'}]; draw(); }; if (top()?.v === 'add') { back(); toast(e.message + ' Your photos are still here.'); } else toast(e.message, 'Try again', back); return; }
  if (cover && !job.stopped) { tell('Straightening the cover…'); const c = await cover; if (c) b.cover = c.cover; }
  busy = null; if (job.stopped) return redrawAdd(); if (!b.title && !b.cover) { redrawAdd(); toast(err || 'Nothing could be read. Try closer, with less shine.'); return; }
  const n = G.inside(b).length, p = G.pieces(b).length; b.source = (b.title ? `This is what was found${n || p ? `, with ${[n && `${n} ${n === 1 ? 'game' : 'games'} inside`, p && `${p} ${p === 1 ? 'piece' : 'pieces'}`].filter(Boolean).join(' and ')}` : ''}. Please check it, then save.` : 'The text could not be read. Please fill in the name.') + (err ? ' ' + err : '');
  emptyTray(''); const show = () => { draft = b; stack = [{v: 'add'}, {v: 'edit'}]; draw(); scrollTo(0, 0); }; if (top()?.v === 'add') show(); else toast('Your game is ready to check', 'Check', show);
}
// Whole pages, small enough to send. The text is large enough to read in one piece.
async function pages(files) {
  let out = []; for (const q of [.88, .7]) { out = []; for (const f of files.filter(Boolean)) { const im = await createImageBitmap(f).catch(() => { throw new Error('That photo could not be opened.'); }), k = Math.min(1, 2000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out.push(c.toDataURL('image/jpeg', q).split(',')[1]); } if (out.join('').length < 8_500_000) break; } return out; // together they must stay small enough to send
}
// From photos, or from a DOI or title: read, look up, and show the filled-in form to check.
async function newThesis(files, typedIn) {
  const job = {stopped: false}, tell = t => { busy = {t, job}; redrawAdd(); }; let b = {...blank(), kind: 'thesis', thesis: {}, ...typedIn}, err = '', cover = null, found = false;
  tell(files.length ? 'Reading your photos…' : 'Looking in the thesis registers…');
  if (files[0]) cover = S.addCover(files[0]).catch(e => { err = 'The cover was not saved: ' + e.message; return null; });
  if (files.length) { try { b = {...b, ...mergeThesis(b, await S.readThesis(await pages(files))).add}; } catch (e) { err = e.message; } }
  if (!job.stopped && (b.title || b.thesis?.doi)) { const f = await findThesis(b, tell); b = f.x; found = f.got.length > 0; if (!f.got.length && f.got.why) err ||= f.got.why; }
  if (cover && !job.stopped) { tell('Straightening the cover…'); const c = await cover; if (c) b.cover = c.cover; }
  busy = null; if (job.stopped) return redrawAdd();
  if (!b.title && !b.cover) { redrawAdd(); toast(err || 'This thesis was not found. Check the DOI, or type the full title.'); return; }
  b.source = (typedIn?.title && !found ? 'This thesis was not found online. You can fill in the rest yourself.' : b.title ? 'This is what was found. Please check it, then save.' : 'The text could not be read. Please fill in the title.') + (err ? ' ' + err : '');
  const show = () => { draft = b; stack = [{v: 'add'}, {v: 'edit'}]; draw(); scrollTo(0, 0); }; if (top()?.v === 'add') show(); else toast('Your thesis is ready to check', 'Check', show);
}
async function tiles(file) {
  let im; try { im = await createImageBitmap(file); } catch { im = await new Promise((ok, no) => { const x = new Image(), u = URL.createObjectURL(file); x.onload = () => ok(x); x.onerror = () => no(new Error('That photo could not be opened.')); x.src = u; }); }
  const W = im.width, H = im.height, wide = W >= H, L = Math.max(W, H), n = L > 2600 ? 3 : L > 1500 ? 2 : 1, out = [];
  for (let i = 0; i < n; i++) {                              // overlapping parts keep small spines readable
    const part = n === 1 ? L : L / n * 1.2, at = n === 1 ? 0 : (L - part) * i / (n - 1), sw = wide ? part : W, sh = wide ? H : part, k = Math.min(1, 1600 / Math.max(sw, sh));
    const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    c.getContext('2d').drawImage(im, wide ? at : 0, wide ? 0 : at, sw, sh, 0, 0, c.width, c.height);
    out.push(c.toDataURL('image/jpeg', .85).split(',')[1]);
  }
  return out;
}
const redrawAdd = () => { if (top()?.v === 'add') drawAdd(); };
function toPicks(list) {
  const rows = [];
  for (const raw of Array.isArray(list) ? list : []) { const x = tidy(raw || {}); if (!x.title) continue; const k = x.kind + words(x.title) + '|' + words(last(x.authors)); const dup = rows.find(z => z.k === k || (z.kind === x.kind && words(z.title.split(':')[0]) === words(x.title.split(':')[0]) && (!z.authors || !x.authors || words(last(z.authors)) === words(last(x.authors))))); if (dup) { dup.about ||= long(raw.aboutAuthor); if (!dup.summary && x.summary) dup.summaryFrom = x.summaryFrom || (raw.full ? 'the back cover' : 'your photo'); for (const f in x) if (!dup[f]) dup[f] = x[f]; continue; } rows.push({...x, k, file: raw.file, about: long(raw.aboutAuthor), aboutFrom: raw.full ? 'the back cover' : 'your photo', summaryFrom: x.summary ? x.summaryFrom || (raw.full ? 'the back cover' : 'your photo') : '', sure: raw.sure !== false}); }
  for (const r of rows) {
    const t = twin(r), adds = !t ? [] : [[r.file && !String(t.cover).startsWith('photo:'), 'your cover photo'], [better(r.summary, r.summaryFrom, t.summary, t.summaryFrom), r.summaryFrom === 'the back cover' ? 'the full text' : 'summary'], [r.reviews && !t.reviews, 'reviews'], [r.isbn && !t.isbn, 'ISBN'], [better(r.about, r.aboutFrom, home.authors?.[writers(t)[0]]?.about, home.authors?.[writers(t)[0]]?.from), 'about the author']].filter(x => x[0]).map(x => x[1]);
    r.on = !t || adds.length > 0; r.old = adds.length ? t.id : ''; r.had = !t ? '' : adds.length ? `You have this one. Adds: ${adds.join(', ')}` : t.want ? 'On your wish list' : 'Already in the library';
  }
  return rows;
}
function review(rows) {
  busy = null; if (!rows.length) { redrawAdd(); toast('No titles could be read. Try closer, with more light.'); return; }
  picks = {rows, shelf: picks?.shelf || '', want: false};
  if (top()?.v === 'add') { stack.push({v: 'review'}); draw(); scrollTo(0, 0); } else toast(`${rows.length} titles are ready to check`, 'Check', () => { stack = [{v: 'add'}, {v: 'review'}]; draw(); });
}
async function readPhotos(files) {
  const job = {stopped: false}, found = []; let bad = 0, err;
  let front = null;
  for (let i = 0; i < files.length && !job.stopped; i++) {
    busy = {t: files.length > 1 ? `Reading photo ${i + 1} of ${files.length}…` : 'Reading the photo…', job}; redrawAdd();
    try {
      const got = await S.readPhoto(await tiles(files[i])), one = got.length === 1 ? got[0] : null;
      if (one && !clean(one.title) && front && (isbnOk(one.isbn) || one.summary || one.reviews) && !(isbnOk(one.isbn) && isbnOk(front.isbn))) { for (const f of ['isbn', 'summary', 'reviews', 'aboutAuthor', 'publisher', 'year']) front[f] ||= one[f]; front.full = one.full; front = null; continue; } // the back of the book before it
      if (one && clean(one.title)) one.file = files[i];             // one book in the photo: use it as the cover
      found.push(...got); front = one && clean(one.title) ? one : null;
    } catch (e) { bad++; err = e; if (/set up|connected|key|sign in/i.test(e.message)) break; }
  }
  busy = null; if (job.stopped && !found.length) return redrawAdd();
  if (!found.length && bad) { redrawAdd(); toast(err.message); return; }
  const titled = found.filter(x => clean(x?.title)), codes = [...new Set(found.filter(x => !clean(x?.title)).map(x => isbnOk(x?.isbn)).filter(Boolean))].filter(n => !titled.some(x => isbnOk(x.isbn) === n));
  for (const n of codes) { try { const b = await Find.isbn(n); if (b) titled.push({...b, sure: true}); } catch { /* listed as not found */ } }
  review(toPicks(titled)); if (bad) toast(`${bad} ${bad === 1 ? 'photo' : 'photos'} could not be read. ${err.message}`);
}
// Books come from the book catalogues, games from Google AI.
async function search(x) {
  if (isGame(x)) { const g = (await S.readGame(x.title))[0]; return g ? {...tidy({...g, kind: 'game'}), source: 'Suggested by Google AI. Please check the details with the box.'} : null; }
  const n = isbnOk(x.isbn), r = x.title ? await Find.details({...x, isbn: n}, S.online) : await Find.isbn(n).then(async f => f && {...f, ...Object.fromEntries(Object.entries(await Find.details({...f, isbn: n}, S.online)).filter(e => e[1]))});
  if (x.title && r && !Object.keys(r).some(k => !['sure', 'why'].includes(k))) return null;
  return r ? {...tidy(r), source: n ? 'Details from the book catalogue. Please check them.' : 'Details from the book catalogue. Your edition may differ, so please check the year and pages.'} : null;
}
async function byIsbn(isbn) {
  const job = {stopped: false}; busy = {t: 'Looking up the ISBN…', job}; redrawAdd(); let r = null, err;
  try { r = await search({kind: 'book', isbn}); } catch (e) { err = e; }
  busy = null; if (job.stopped || top()?.v !== 'add') return redrawAdd();
  if (err) { redrawAdd(); toast(err.message); return; }
  draft = {...blank(), ...(r || {}), kind: 'book', isbn}; stack.push({v: 'edit'}); draw(); scrollTo(0, 0); if (!r) toast('That ISBN was not found. Please fill in the title.');
}
async function typed(text) {
  text = text.trim(); if (!text) return; if (ui.kind === 'thesis') return newThesis([], Find.doi(text) ? {thesis: {doi: Find.doi(text)}} : {title: clean(text)}); if (isbnOk(text)) return byIsbn(isbnOk(text));
  if (/^[\d\s-]{9,20}X?$/i.test(text)) { toast('That ISBN has a wrong digit. Please check it.'); return; }
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean), job = {stopped: false}; busy = {t: 'Sorting your list…', job}; redrawAdd();
  let rows, note = '';
  try {
    if (lines.every(isbnOk)) { rows = []; for (const l of lines) { const b = await Find.isbn(isbnOk(l)); rows.push(b || {title: 'ISBN ' + isbnOk(l), isbn: l, sure: false}); } }
    else rows = await S.readList(text, ui.kind);
  } catch (e) { note = 'Added as typed. ' + e.message; rows = lines.map(l => { const [t, ...a] = l.split(/\s+[-–—]\s+|\s+by\s+|\t/i); return {title: t, authors: a.join(' '), kind: ui.kind}; }); }
  busy = null; if (job.stopped) return redrawAdd(); review(toPicks(rows)); if (note) toast(note);
}
function drawReview() {
  const n = picks.rows.filter(r => r.on).length, un = picks.rows.filter(r => !r.sure).length;
  app.innerHTML = bar('Check the list') + `<form class="page" id="review"><p>${picks.rows.length} ${picks.rows.length === 1 ? 'title' : 'titles'} found.${un ? ` ${un} ${un === 1 ? 'is' : 'are'} hard to read, so please check ${un === 1 ? 'it' : 'them'}.` : ''} Untick what you don’t want.</p>
  <div class="panel"><label class="f">Put them on<select id="p-shelf">${shelfOpts(picks.shelf)}</select></label><label class="row" style="justify-content:flex-start"><input type="checkbox" id="p-want"${picks.want ? ' checked' : ''}>These are for the wish list</label></div>
  <div>${picks.rows.map((r, i) => `<div class="pick"><input type="checkbox" id="k${i}" data-k="${i}"${r.on ? ' checked' : ''} aria-label="Add ${h(r.title)}"><div><input id="t${i}" data-t="${i}" value="${h(r.title)}" aria-label="Title" maxlength="200"><div class="kindrow"><select id="n${i}" data-n2="${i}" aria-label="Kind">${opts(KINDS, r.kind)}</select>${isGame(r) ? `<span class="soft">${h(play(r))}</span>` : `<input id="a${i}" data-w="${i}" value="${h(r.authors)}" aria-label="Author" placeholder="Author" maxlength="200">`}</div>${r.had || !r.sure ? `<span class="soft warn">${h(r.had || 'Please check this one')}</span>` : ''}</div></div>`).join('')}</div>
  <div class="foot"><button class="btn" id="p-go"${n ? '' : ' disabled'}>Add ${n}</button></div></form>`;
}
const countPicks = () => { const n = picks.rows.filter(r => r.on && r.title.trim()).length, b = $('#p-go'); if (b) { b.disabled = !n; b.textContent = `Add ${n}`; } };
async function savePicks() {
  const go = $('#p-go'), todo = picks.rows.filter(r => r.on && r.title.trim()); go.disabled = true; go.textContent = 'Saving…';
  const news = todo.filter(r => !r.old), olds = todo.filter(r => r.old); let failed = '';
  for (const r of todo) if (r.file && !r.cover) { go.textContent = `Saving the cover of ${r.title.slice(0, 24)}…`; try { const c = await S.addCover(r.file); r.cover = c.cover; shots[r.old || (r.id ||= newId())] = {file: r.file, corners: c.corners}; } catch (e) { failed = e.message; } }
  go.textContent = 'Saving…';
  const rows = news.map(r => { const {on, sure, had, k, about, aboutFrom, file, old, ...x} = r; r.id ||= newId(); return {...blank(), ...x, id: r.id, title: r.title.trim(), authors: r.authors.trim(), want: picks.want, shelf: picks.want ? '' : picks.shelf, added: today()}; });
  if (!await save(async () => {
    if (rows.length) await S.add(rows);
    for (const r of olds) { const b = byId(r.old), add = {}; if (!b) continue; for (const f of ['isbn', 'publisher', 'year', 'authors', 'series', 'reviews']) if (!b[f] && r[f]) add[f] = r[f]; if (r.cover) add.cover = r.cover; if (better(r.summary, r.summaryFrom, b.summary, b.summaryFrom)) { add.summary = r.summary; add.summaryFrom = r.summaryFrom; } if (Object.keys(add).length) await S.change(b.id, add); }
    for (const x of todo) { const w = writers(x.old ? byId(x.old) || x : x)[0]; if (w && better(x.about, x.aboutFrom, home.authors?.[w]?.about, home.authors?.[w]?.from)) await S.author(w, {about: x.about, from: x.aboutFrom}); }
  })) { if (top()?.v === 'review') drawReview(); return; }
  later(todo.map(r => r.old || r.id));
  const want = picks.want; if (!todo.some(x => x.kind === ui.kind)) ui.kind = todo[0].kind; picks = null; stack = []; ui.tab = want ? 'wish' : 'library'; ui.q = ''; ui.f = {}; draw(); scrollTo(0, 0); toast(failed ? `Saved, but not every cover. ${failed}` : [rows.length && `${rows.length} added`, olds.length && `${olds.length} updated`].filter(Boolean).join(', '));
}

/* ---- settings ---- */
// One shelf, also opened by the QR code on its label.
const shelfLabel = s => FamilyApps.label([{a: s.name, place: 'Shelves', qr: location.origin + '/family-recipes/library/?shelf=' + s.id}]);
/* ---- what is still missing ---- */
const PARTS = {
  book: [['cover', 'cover'], ['summary', 'summary'], ['authors', 'author'], ['year', 'year'], ['pages', 'pages'], ['publisher', 'publisher'], ['isbn', 'ISBN'], ['genre', 'genre'], ['language', 'language'], ['shelf', 'shelf']],
  game: [['cover', 'cover'], ['minP', 'players'], ['mins', 'time'], ['age', 'age'], ['shelf', 'shelf']],
  thesis: [['cover', 'cover'], ['summary', 'abstract'], ['authors', 'author'], ['uni', 'university'], ['supervisors', 'supervisors'], ['defended', 'defence date'], ['pages', 'pages'], ['doi', 'DOI'], ['link', 'full text'], ['shelf', 'shelf']]
};
const holes = b => (PARTS[b.kind] || PARTS.book).filter(([k]) => !(k === 'mins' && inBox(b)) && !(k === 'shelf' ? shelfName(b.shelf) : k === 'cover' ? pic(b) : k in b ? b[k] : b.thesis?.[k])).map(x => x[0]);
const partial = () => books.filter(b => !b.want && inKind(b) && holes(b).length);
let miss = {f: '', y: 0};
function drawMissing() {
  const own = books.filter(b => !b.want && inKind(b)), l = partial(), P = PARTS[ui.kind], n = Object.fromEntries(P.map(([k]) => [k, l.filter(b => holes(b).includes(k)).length])); if (miss.f && !n[miss.f]) miss.f = '';
  const show = l.filter(b => !miss.f || holes(b).includes(miss.f)).sort((a, b) => holes(b).length - holes(a).length || order(a, b)), name = k => P.find(p => p[0] === k)[1], open = gaps().filter(b => inKind(b) && findable(b)).length;
  const how = {cover: 'Open one and tap Photo of the front.', shelf: ''}[miss.f] ?? 'Open one and tap Edit to type it in, or take a photo.';
  app.innerHTML = bar('What is missing') + `<main class="page miss"><div class="kinds">${Object.entries(NAMES).filter(x => x[0] !== 'tool' && x[0] !== 'museum').map(([k, t]) => `<button data-a="misskind" data-v="${k}" aria-pressed="${ui.kind === k}">${t}</button>`).join('')}</div>
  <p role="status">${!own.length ? 'Nothing here yet.' : l.length ? `${l.length} of ${count(own.length)} ${l.length === 1 ? 'has' : 'have'} something missing. Choose what you want to fill in.` : 'Nothing is missing. Well done!'}</p>
  ${l.length ? `<div class="chips"><button data-a="missing" data-f="" aria-pressed="${!miss.f}">Anything <b>${l.length}</b></button>${P.filter(([k]) => n[k]).map(([k, t]) => `<button data-a="missing" data-f="${k}" aria-pressed="${miss.f === k}">No ${t} <b>${n[k]}</b></button>`).join('')}</div>
  ${hunt ? `<div class="panel"><p role="status" id="hunt">${h(hunt.t)}</p><button class="btn second" data-a="nohunt">Stop</button></div>` : ui.kind !== 'game' && miss.f !== 'shelf' ? open ? `<button class="btn" data-a="hunt">${ico.find}Look online for ${open === 1 ? 'the missing details' : `all ${open} at once`}</button>` : `<p class="soft">These were already looked up online on this device. ${how}</p>` : how ? `<p class="soft">${how}</p>` : ''}
  ${miss.f === 'shelf' ? '<button class="btn" data-a="place">Put these on a shelf</button>' : ''}
  <div>${show.map(b => `<button class="li" data-a="missopen" data-id="${h(b.id)}"><span class="mini" style="${cloth(b)}">${pic(b)}</span><span><b>${h(b.title)}</b><span class="soft">${h(isGame(b) ? '' : b.authors)}</span><span class="gap">No ${h(holes(b).map(name).join(', '))}</span></span></button>`).join('')}</div>` : ''}</main>`;
}
const findable = b => holes(b).some(k => k !== 'shelf' && k !== 'genre'); // a shelf cannot be found online
const huntShow = () => top()?.v === 'missing' ? drawMissing() : drawSettings();
/* ---- put several books on a shelf in one go ---- */
let place = null; // {to, on: ticked ids, q, all}
const placeList = () => { const q = fold(place.q).split(' ').filter(Boolean); return books.filter(b => !b.want && (place.all || !shelfName(b.shelf)) && !(place.to && b.shelf === place.to)).filter(b => q.every(w => fold(b.title + ' ' + b.authors).includes(w))).sort(order); };
function placeRows() {
  const l = placeList(), el = $('#placelist'); if (!el) return;
  el.innerHTML = l.map(b => `<label class="li pick"><span class="mini" style="${cloth(b)}">${pic(b)}</span><span><b>${h(b.title)}</b><span class="soft">${h([isGame(b) ? play(b) : b.authors, shelfName(b.shelf) ? 'Now on ' + shelfName(b.shelf) : ''].filter(Boolean).join(' · '))}</span></span><input type="checkbox" data-pick="${h(b.id)}"${place.on.has(b.id) ? ' checked' : ''}></label>`).join('') || `<p class="soft" style="padding:18px 0">${place.q ? 'Nothing matches. Try fewer words.' : 'Every book and game has a place.'}</p>`;
  placeCount();
}
function placeCount() {
  const n = place.on.size, l = placeList(), full = l.length && l.every(b => place.on.has(b.id)), t = $('#tickall'), go = $('#placego'); if (!go) return;
  t.hidden = !l.length; t.textContent = full ? 'Untick all' : `Tick all ${l.length}`; go.disabled = !n || !place.to; go.textContent = !n ? 'Tick the books first' : !place.to ? 'Choose a shelf' : `Put ${n} on ${shelfName(place.to)}`;
}
function drawPlace() {
  app.innerHTML = bar('Put on a shelf') + `<main class="page place"><p class="soft">Tick everything that stands in the same place, then choose the shelf below.</p>
  <input id="placeq" type="search" placeholder="Search" aria-label="Search books and games" value="${h(place.q)}" autocomplete="off"><div class="row"><label class="row" style="justify-content:flex-start;gap:10px"><input type="checkbox" id="placeall"${place.all ? ' checked' : ''}>Also show what has a shelf</label><button class="link" id="tickall" data-a="tickall"></button></div>
  <div id="placelist"></div><div class="foot"><label class="f">Shelf<select id="place-shelf">${shelfOpts(place.to).replace('No shelf yet', 'Choose a shelf')}</select></label><button class="btn" id="placego" data-a="placego"></button></div></main>`;
  placeRows();
}
function drawShelf(id) {
  const s = shelves().find(x => x.id === id); if (!s) { app.innerHTML = bar('Shelf') + '<main class="page"><p>This shelf was removed.</p></main>'; return; }
  const l = books.filter(b => b.shelf === id && !b.want).sort(order);
  app.innerHTML = bar(s.name) + `<main class="page"><div><p class="soft" style="padding-bottom:10px">${l.length ? `${l.length} ${l.length === 1 ? 'title' : 'titles'}` : 'Nothing on this shelf yet.'}</p>${l.map(line).join('')}</div><button class="btn second" data-a="place" data-id="${h(s.id)}">Add books to this shelf</button>${window.FamilyApps?.label && FamilyApps.may('labels') ? `<a class="btn second" style="text-decoration:none" href="${h(shelfLabel(s))}">Print a label with a QR code</a><p class="soft">Scan the code on the shelf with your phone’s camera to see this list.</p>` : ''}</main>`;
}
function drawSettings() {
  const n = id => books.filter(b => b.shelf === id && !b.want).length;
  app.innerHTML = bar('Shelves and settings') + `<main class="page"><section><h2>Shelves</h2><p class="soft">For example “Living room, top left”. Change a name by typing over it.</p>${shelves().map((s, i) => `<div class="row" style="padding-top:10px"><input id="s${i}" data-s="${h(s.id)}" value="${h(s.name)}" aria-label="Shelf name" maxlength="60"><span class="soft" style="flex:none">${n(s.id)}</span><button class="link" data-a="shelf" data-id="${h(s.id)}" aria-label="Open ${h(s.name)}">Open</button><button class="link" data-a="dropshelf" data-id="${h(s.id)}">Remove</button></div>`).join('')}
  <form class="row" id="newshelf" style="padding-top:10px"><input id="ns" placeholder="New shelf" aria-label="New shelf" maxlength="60" required><button class="btn" style="width:auto">Add</button></form>${shelves().length ? `<p style="padding-top:12px">Open a shelf to print its label. The QR code on it shows what stands there.</p>` : ''}</section>
  <section><h2>Book details from the web</h2><p class="soft">${gaps().length ? `${gaps().length} ${gaps().length === 1 ? 'book has' : 'books have'} something missing: publisher, year, pages, ISBN, cover, full summary or author. What you filled in yourself stays as it is.` : 'Everything that could be found has been filled in.'}</p>${hunt ? `<p role="status" id="hunt">${h(hunt.t)}</p><button class="btn second" data-a="nohunt">Stop</button>` : S.older ? '<p>Run the newest library-setup.sql in Supabase first.</p>' : books.some(lacks) ? `<button class="btn second" data-a="hunt" style="margin-top:10px">${gaps().length ? 'Look for what is missing' : 'Look again'}</button>` : ''}</section>
  <section><h2 style="margin-bottom:10px">Backup</h2><button class="btn second" data-a="csv">Save the library as a spreadsheet file</button></section>
  <section><p class="soft">Signed in as ${h(nameOf(S.me))}. This is the same sign-in as Our Recipes.</p><button class="btn plain" data-a="signout">Sign out</button></section></main>`;
}
// Books without a year get one by themselves, once per device: a quick look in the catalogue, without Google AI.
let yearsRan = false, thesesRan = false;
async function fillYears() {
  if (yearsRan || S.older) return; yearsRan = true; const KEY = 'library-years-1'; let seen = []; try { seen = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { /* no storage */ }
  let n = 0; for (const id of books.filter(b => !isGame(b) && !isThesis(b) && !b.year && !seen.includes(b.id)).map(b => b.id)) {
    if (hunt) return; let b = byId(id); if (!b) continue; let x; try { x = await Find.details({...b, isbn: isbnOk(b.isbn)}); } catch { break; }
    b = byId(id); if (b && !b.year && /^\d{4}$/.test(x.year || '')) { const add = {year: x.year}; if (x.first) add.notes = [b.notes, FIRST].filter(Boolean).join('\n'); try { await S.change(id, add); } catch { break; } Object.assign(b, add); n++; }
    seen.push(id); try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* no storage */ } await new Promise(r => setTimeout(r, 900));
  }
  if (n) { await refresh(); if (!stack.length) changed(); toast(`Added the year to ${n} ${n === 1 ? 'book' : 'books'}.`); }
}
let hunt = null;
const lacks = b => isThesis(b) ? !S.noTheses && (thin(b) || !b.cover) : !isGame(b) && (!b.cover || !b.publisher || !b.year || !b.pages || !b.isbn || rank(b.summary, b.summaryFrom) < 2 || mixed(b) || writers(b).some(w => rank(home.authors?.[w]?.about, home.authors?.[w]?.from) < 2));
let tried = new Set(); try { tried = new Set(JSON.parse(localStorage.getItem('library-tried-4') || '[]')); } catch { /* no storage */ }
const didTry = id => { tried.add(id); try { localStorage.setItem('library-tried-4', JSON.stringify([...tried])); } catch { /* no storage */ } };
const gaps = () => books.filter(b => lacks(b) && !tried.has(b.id));
// New books are looked up quietly, one after the other.
const queue = []; let running = false;
async function later(ids) {
  queue.push(...ids); if (running) return; running = true;
  while (queue.length) { const b = byId(queue.shift()); if (b && lacks(b)) { try { await enrich(b); didTry(b.id); await refresh(); } catch { /* stays on the list in the settings */ } await new Promise(r => setTimeout(r, 1200)); } }
  running = false;
}
async function findCovers() {
  const job = hunt = {t: 'Looking…'}, known = new Set(), wait = ms => new Promise(r => setTimeout(r, ms)), n = {}; let i = 0, why = ''; if (!gaps().length) tried = new Set(); const only = top()?.v === 'missing' ? ui.kind : ''; huntShow(); const list = gaps().filter(b => !only || (b.kind || 'book') === only && findable(b));
  const sum = () => Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ') || 'nothing yet';
  try {
    for (const b of list) {
      job.t = `Looking for ${++i} of ${list.length}. Found so far: ${sum()}.`; const el = $('#hunt'); if (el) el.textContent = job.t;
      const got = await enrich(b); if (hunt !== job) return; for (const k of got) n[k] = (n[k] || 0) + 1; if (got.why) why = got.why; await wait(500);
      if (!isThesis(b)) for (const w of writers(b)) if (!known.has(w) && rank(home.authors?.[w]?.about, home.authors?.[w]?.from) < 2) { known.add(w); const x = await Find.author(w, books.filter(z => writers(z).includes(w)).map(z => z.title)); if (hunt !== job) return; const a = home.authors?.[w]; if (x && (!a || better(x.about, x.from, a.about, a.from))) { await S.author(w, x); if (x.about) n.authors = (n.authors || 0) + 1; } await wait(1200); }
      if (!got.why) didTry(b.id); if (hunt !== job) return;
    }
  } catch (e) { if (hunt === job) { hunt = null; await refresh(); draw(); toast(e.message); } return; }
  hunt = null; await refresh(); if (['settings', 'missing'].includes(top()?.v)) draw(); toast(`Found: ${sum().replace('nothing yet', 'nothing new')}.${why ? ' ' + why : ''}`);
}
async function csv() {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const rows = [['Kind','Title','Author','Series','Number','Shelf','Belongs to','Genre','Language','Publisher','Year','Pages','ISBN','Fewest players','Most players','Minutes','Age','Times played','Type','Games inside','Pieces missing','Wish list','Lent to','Lent on','Due back','Summary','Reviews','Notes','University','Group','Supervisors','Defended','DOI','Full text','Field','Topics','How we know the author','Highlights','Key ideas', ...people().flatMap(p => [p.name + ' status', p.name + ' stars'])]];
  for (const b of books.slice().sort(order)) rows.push([isThesis(b) ? 'PhD thesis' : isGame(b) ? 'Game' : 'Book', b.title, b.authors, b.series, b.seriesNo, shelfName(b.shelf), nameOf(b.owner), b.genre, b.language, b.publisher, b.year, b.pages || '', b.isbn, b.minP || '', b.maxP || '', b.mins || '', b.age || '', (b.played?.length || 0) + (isGame(b) ? G.rounds(b).length : 0) || '', b.game?.type || '', G.inside(b).map(u => u.name).join(', '), G.pieces(b).filter(p => p.state !== 'here').map(p => p.name).join(', '), b.want ? 'Yes' : '', b.loan?.to, b.loan?.since, b.loan?.due, b.summary, b.reviews, b.notes, ...['uni', 'group', 'supervisors', 'defended', 'doi', 'link', 'field', 'topics', 'know'].map(k => b.thesis?.[k] || ''), Q.of(b).map(q => q.text + (q.page ? ` (page ${q.page})` : '')).join('\n\n'), K.text(b), ...people().flatMap(p => [b.readers?.[p.id]?.s || '', b.readers?.[p.id]?.r || ''])]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], {type: 'text/csv'})); a.download = `our-library-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* ---- moving around ---- */
function draw() {
  const t = top(); if (!t) return drawHome();
  if (t.v === 'book') drawBook(t.id); else if (t.v === 'edit' && draft) drawEdit(); else if (t.v === 'corners') drawCorners(t.id); else if (t.v === 'add') drawAdd(); else if (t.v === 'review' && picks) drawReview(); else if (t.v === 'settings') drawSettings(); else if (t.v === 'shelf') drawShelf(t.id); else if (t.v === 'place' && place) drawPlace(); else if (t.v === 'missing') drawMissing(); else if (t.v === 'tray') drawTray(); else if ((G.views[t.v] || Q.views[t.v] || K.views[t.v]) && (app.innerHTML = (G.views[t.v] || Q.views[t.v] || K.views[t.v])(t))) { /* drawn */ } else if (MU.views[t.v]) app.innerHTML = MU.views[t.v](t); else if (TL.views[t.v]) app.innerHTML = TL.views[t.v](t); else { stack = []; drawHome(); }
}
document.addEventListener('input', e => { if (e.target.id === 'placeq' && place) { place.q = e.target.value; placeRows(); } });
document.addEventListener('focusout', e => { if (e.target.id === 'q' && !ui.q) setTimeout(() => { if (!top()) results(); }, 250); });
let homeY = 0;
const go = s => { if (!stack.length) homeY = scrollY; lending = false; stack.push(s); draw(); scrollTo(0, 0); };
let homeward = false;                                        // opened from the family home page, so Back goes there again
const back = () => { if (homeward && stack.length === 1) { location.href = '/family-recipes/home/'; return; } const t = stack.pop(); lending = false; if (t?.v === 'edit') { draft = null; } if (t?.v === 'review') picks = null; if (t?.v === 'hl') Q.drop(); K.leave(t?.v); TL.leave(t?.v); MU.leave(t?.v); draw(); scrollTo(0, top()?.v === 'missing' ? miss.y : stack.length ? 0 : homeY); };
function askShelf(sel, set) {                                 // "New shelf…" turns the list into a field
  const box = document.createElement('div'); box.className = 'row'; box.innerHTML = '<input id="quick" placeholder="Name of the shelf" aria-label="Name of the new shelf" maxlength="60"><button type="button" class="link">Add</button>'; sel.replaceWith(box);
  const inp = $('input', box), done = async () => { const name = clean(inp.value, 60); let id = ''; if (name) { const had = shelves().find(s => fold(s.name) === fold(name)); id = had?.id || newId(); if (!had && !await save(() => S.shelf({id, name, sort: shelves().length}))) return; } set(id); sel.innerHTML = shelfOpts(id); box.replaceWith(sel); };
  inp.focus(); $('button', box).onclick = done; inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); done(); } };
}
G = window.LibraryGames({S, h, opts, ico, I, bar, clean, fold, words, day, today, newId, people, nameOf, byId, toast, save, patch, top, go, back, draw, pages, books: () => books, rounds: () => home.rounds || []});
Q = window.LibraryQuotes({S, h, ico, I, bar, clean, words, day, newId, nameOf, byId, toast, save, top, go, back, draw, pages, quotes: () => home.quotes || []});
K = window.LibraryIdeas({S, h, ico, I, bar, clean, today, newId, byId, toast, save, top, go, back, draw, pages});
TL = window.LibraryTools({S, h, opts, ico, I, bar, clean, words, day, today, newId, toast, save, top, go, back, draw, pages, tools: () => home.tools, results: () => results(), refresh: () => refresh(), home: () => { stack = []; ui.tab = 'library'; ui.kind = 'tool'; ui.q = ''; draw(); scrollTo(0, 0); }});
MU = window.LibraryMuseum({S, h, ico, I, bar, clean, words, day, today, newId, toast, save, top, go, back, draw, TL, tools: () => home.tools});
const does = {
  back, flow: d => flowGo(flow.i + +d.d, true), guide, add: () => ui.kind === 'tool' && ui.tab === 'library' ? TL.acts.tooladd({}) : ui.kind === 'museum' && ui.tab === 'library' ? MU.acts.museumadd() : go({v: 'add'}), settings: () => go({v: 'settings'}), book: d => go({v: 'book', id: d.id}), all: () => { all = true; results(); },
  tab: d => { ui.tab = d.v; all = false; drawHome(); scrollTo(0, 0); }, look: d => { ui.look = d.v; try { localStorage.setItem('library-look', d.v); } catch { /* no storage */ } drawHome(); }, filters: () => { ui.open = !ui.open; drawHome(); }, clear: () => { ui.f = {}; drawHome(); },
  kind: d => { ui.kind = d.v; ui.f = {}; all = false; drawHome(); }, apps: () => FamilyApps.open('library'), hunt: findCovers, nohunt: async () => { hunt = null; await refresh(); huntShow(); }, signout: async () => { await S.signOut().catch(() => {}); location.reload(); },
  played: async () => { const b = byId(top().id), old = b.played || []; if (old.includes(today())) { toast('Already noted for today.'); return; } if (await patch(b.id, {played: [...old, today()].slice(-200)})) toast('Noted. Have fun!', 'Undo', () => patch(b.id, {played: old})); },
  corners: () => go({v: 'corners', id: top().id}),
  usecorners: () => { const {id, c} = crop, st = shots[id]; crop = null; back(); say(id, 'front', 'Saving the cover…'); (async () => { try { const x = await S.addCover(st.file, c); st.corners = c; await S.change(id, {cover: x.cover}); say(id, 'front', 'Cover saved.'); await refresh(); } catch (e) { say(id, 'front', 'Not saved. ' + e.message); } })(); },
  one: async (d, el) => { const id = top().id; el.disabled = true; el.textContent = 'Looking online…'; let m; try { const got = await enrich(byId(id)); await refresh(); m = got.length ? `Found: ${got.join(', ')}` : got.why || 'Nothing more was found online.'; } catch (e) { m = e.message; } if (top()?.v === 'book' && top().id === id) drawBook(id); toast(m); },
  ...G.acts, ...Q.acts, ...K.acts, ...TL.acts, ...MU.acts, hand: () => { draft = blank(); go({v: 'edit'}); }, shoot: d => { aim = {id: top().id, side: d.side}; picker.click(); },
  edit: () => { const b = byId(top().id); draft = {...blank(), ...body(b), id: b.id, was: b.summary, wasR: b.reviews}; go({v: 'edit'}); }, stop: () => { if (busy) busy.job.stopped = true; busy = null; redrawAdd(); },
  lend: () => { lending = true; draw(); $('#l-to').focus(); },
  returned: async () => { const b = byId(top().id); if (await patch(b.id, {loan: null, loans: [...(b.loans || []), {to: b.loan.to, since: b.loan.since, back: today()}].slice(-50)})) toast('Welcome back on the shelf'); },
  got: async () => { const id = top().id; if (await patch(id, {want: false, added: today()})) { const b = byId(id); draft = {...blank(), ...body(b), id, want: false}; go({v: 'edit'}); toast('Moved to the library. Choose a shelf for it.'); } },
  more: d => { const w = writers(byId(top().id))[d.i]; stack = []; ui.tab = 'library'; ui.kind = 'book'; ui.f = {}; ui.q = w; draw(); scrollTo(0, 0); },
  wrong: async d => { const w = writers(byId(top().id))[d.i], old = home.authors[w]; if (await save(() => S.author(w, {about: ''}))) toast('Removed', 'Undo', () => save(() => S.author(w, old))); },
  status: d => mark(byId(top().id), {s: d.v}),
  rate: d => { const b = byId(top().id), r = b.readers?.[S.me] || {}, n = +d.n; mark(b, {s: 'read', r: r.r === n ? 0 : n}); },
  remove: async () => { const id = top().id; if (await save(() => S.hide(id, true))) { back(); toast('Removed', 'Undo', () => save(() => S.hide(id, false))); } },
  shelf: d => go({v: 'shelf', id: d.id}),
  missing: d => { miss.f = d.f || ''; if (top()?.v === 'missing') drawMissing(); else { miss.y = 0; go({v: 'missing'}); } }, misskind: d => { ui.kind = d.v; ui.f = {}; miss = {f: '', y: 0}; drawMissing(); }, missopen: d => { miss.y = scrollY; go({v: 'book', id: d.id}); },
  tray: d => { if (tray.id !== (d.id || '')) emptyTray(d.id || ''); go({v: 'tray'}); }, traydrop: d => { URL.revokeObjectURL(tray.shots.splice(+d.i, 1)[0].url); drawTray(); }, trayfirst: d => { tray.shots.unshift(...tray.shots.splice(+d.i, 1)); drawTray(); },
  trayread: () => { const files = tray.shots.map(x => x.file), id = tray.id; if (!files.length) return; stack.pop(); if (id) { draw(); G.readBox(id, files).then(ok => { if (ok && tray.id === id) emptyTray(id); }); } else newGame(files); scrollTo(0, 0); },
  place: d => { place = {to: d.id || '', on: new Set(), q: '', all: !!d.id && !books.some(b => !b.want && !shelfName(b.shelf))}; go({v: 'place'}); },
  tickall: () => { const l = placeList(), full = l.every(b => place.on.has(b.id)); for (const b of l) full ? place.on.delete(b.id) : place.on.add(b.id); placeRows(); },
  placego: async () => {
    const to = place.to, name = shelfName(to), go = $('#placego'), was = new Map(), todo = [...place.on].map(byId).filter(b => b && b.shelf !== to); if (!name || !todo.length) return; go.disabled = true; let why = '';
    for (const b of todo) { go.textContent = `Saving ${was.size + 1} of ${todo.length}…`; try { await S.change(b.id, {shelf: to}); was.set(b.id, b.shelf || ''); } catch (e) { why = e.message; break; } }
    for (const id of was.keys()) place.on.delete(id); await refresh(); const more = books.some(b => !b.want && !shelfName(b.shelf));
    if (top()?.v === 'place') { if (!why && !more) stack.pop(); place.q = ''; draw(); scrollTo(0, 0); }
    if (!was.size) return toast('Not saved. ' + why);
    toast(`${was.size} on ${name}.${why ? ` ${todo.length - was.size} not saved: ${why}` : ''}`, 'Undo', async () => { for (const [id, old] of was) if (!await save(() => S.change(id, {shelf: old}))) break; await refresh(); draw(); });
  },
  dropshelf: async d => { const x = shelves().find(s => s.id === d.id), sort = shelves().indexOf(x); if (await save(() => S.hideShelf(d.id))) { drawSettings(); toast('Shelf removed. Everything on it is kept.', 'Undo', async () => { if (await save(() => S.shelf({...x, sort}))) draw(); }); } },
  csv,
  lookup: async (d, el) => {
    const mine = draft; mine.isbn ||= ''; if (!mine.title.trim() && !isbnOk(mine.isbn) && !Find.doi(mine.thesis?.doi)) { toast('Type a title or an ISBN first.'); return; }
    el.disabled = true; el.textContent = 'Looking on the web…'; let r, err;
    if (isThesis(mine)) { const f = await findThesis({...mine, thesis: cleanThesis(mine.thesis)}, m => { el.textContent = m; }); if (draft !== mine || top()?.v !== 'edit') return; for (const k of ['title', 'authors', 'year', 'pages', 'isbn', 'language', 'summary', 'summaryFrom']) if (!mine[k] && f.x[k]) mine[k] = f.x[k]; mine.thesis = f.x.thesis; drawEdit(); toast(f.got.length ? `Found: ${f.got.join(', ')}. Please check.` : f.got.why || 'This thesis was not found.'); return; }
    try { r = await search(mine); } catch (e) { err = e; }
    if (draft !== mine || top()?.v !== 'edit') return;
    if (r) for (const k in r) if (k !== 'kind' && !mine[k]) mine[k] = r[k];
    drawEdit(); toast(err ? err.message : r ? 'Empty fields filled in. Please check them.' : 'No certain match was found.');
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) does[b.dataset.a]?.(b.dataset, b); });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'q') { ui.q = t.value; all = false; results(); }
  else if (t.id === 'paste') ui.paste = t.value;
  else if (d.th && draft) { (draft.thesis ||= {})[d.th] = t.value; if (d.th === 'defended' && t.value) { draft.year = t.value.slice(0, 4); const y = $('#e-year'); if (y) y.value = draft.year; } }
  else if (d.g && draft) (draft.game ||= {})[d.g] = t.value;
  else if (d.d && draft && t.value !== '+') { draft[d.d] = t.type === 'checkbox' ? t.checked : t.value; if (d.d === 'summary') draft.summaryFrom = ''; if (d.d === 'kind') return drawEdit(); if (/title|authors|isbn/.test(d.d)) dup(); }
  else if (d.t != null) { picks.rows[d.t].title = t.value; countPicks(); } else if (d.w != null) picks.rows[d.w].authors = t.value;
});
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'group') { ui.group = t.value; results(); } else if (d.f) { ui.f[d.f] = t.value; drawHome(); }
  else if (t.id === 'photo') { const f = [...t.files].slice(0, 24); if (f.length) readPhotos(f); }
  else if (t.id === 'trayphotos') { const f = [...t.files], room = MOST - tray.shots.length; for (const file of f.slice(0, room)) tray.shots.push({file, url: URL.createObjectURL(file)}); drawTray(); if (f.length > room) toast(`Up to ${MOST} photos fit. ${f.length - room} ${f.length - room === 1 ? 'was' : 'were'} left out.`); }
  else if (t.id === 'e-cover' && t.files[0]) { const mine = draft; t.disabled = true; const note = m => { const el = $('#e-shot'); if (el && draft === mine) el.textContent = m; }; note('Saving the photo…'); const save = $('.foot .btn'); save.disabled = true; try { const c = (await S.addCover(t.files[0])).cover; if (draft === mine) { draft.cover = c; $('#e-pic').innerHTML = pic(draft); note('The cover is ready. Tap Save to keep it.'); } } catch (x) { note(x.message); } t.value = ''; t.disabled = false; save.disabled = false; }
  else if (t.id === 'e-back' && t.files[0]) {
    const mine = draft, say = m => { const el = $('#e-shot'); if (el && draft === mine) el.textContent = m; }; say(isThesis(mine) ? 'Reading the page…' : 'Reading the back…');
    try {
      if (isThesis(mine)) { const y = await S.readThesis(await pages([t.files[0]])); if (draft !== mine) return; const m = mergeThesis(mine, y); Object.assign(mine, m.add); drawEdit(); say(m.got.length ? `From the page: ${m.got.join(', ')}. Tap Find the missing details for the rest.` : 'Nothing new could be read. Try closer, with less shine.'); return; }
      const x = (await S.readPhoto(await tiles(t.files[0])))[0]; if (draft !== mine) return; const got = [];
      if (x) { const from = x.full ? 'the back cover' : 'your photo', y = tidy({...x, summaryFrom: from}); for (const [f, n] of [['title', 'title'], ['authors', 'author'], ['summary', 'summary'], ['reviews', 'reviews'], ['isbn', 'ISBN'], ['publisher', 'publisher'], ['year', 'year']]) if (!mine[f] && y[f]) { mine[f] = y[f]; if (f === 'summary') mine.summaryFrom = from; got.push(n); } if (x.aboutAuthor) { mine.about = long(x.aboutAuthor); mine.aboutFrom = from; got.push('about the author'); } }
      drawEdit(); say(got.length ? `From the back: ${got.join(', ')}. Please check, then save.` : 'Nothing new could be read. Try closer, with less shine.');
    } catch (x) { say(x.message); } t.value = '';
  }
  else if (t.id === 'e-shelf' && t.value === '+') askShelf(t, id => { if (draft) draft.shelf = id; });
  else if (t.id === 'place-shelf') { if (t.value === '+') askShelf(t, id => { if (place) { place.to = id; setTimeout(placeRows); } }); else { place.to = t.value; for (const id of place.on) if (byId(id)?.shelf === place.to) place.on.delete(id); placeRows(); } }
  else if (t.id === 'placeall') { place.all = t.checked; placeRows(); }
  else if (d.pick) { t.checked ? place.on.add(d.pick) : place.on.delete(d.pick); placeCount(); }
  else if (t.id === 'p-shelf') { if (t.value === '+') askShelf(t, id => { if (picks) picks.shelf = id; }); else picks.shelf = t.value; }
  else if (d.n2 != null) { picks.rows[d.n2].kind = t.value; drawReview(); }
  else if (t.id === 'p-want') picks.want = t.checked; else if (d.k != null) { picks.rows[d.k].on = t.checked; countPicks(); }
  else if (t.id === 'l-on') { const x = $('#l-due'); x.min = t.value; if (x.value && x.value < t.value) x.value = ''; }
  else if (d.s) { const name = clean(t.value, 60); if (!name) { t.value = shelfName(d.s); return; } if (await save(() => S.shelf({id: d.s, name, sort: shelves().findIndex(s => s.id === d.s)}))) toast('Shelf renamed'); }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const id = e.target.id; G.submit(id); Q.submit(id); K.submit(id); TL.submit(id, e.target); MU.submit(id, e.target);
  if (id === 'login') { const b = $('.btn', e.target); b.disabled = true; try { await S.signIn($('#email').value.trim(), $('#password').value); $('#toast').hidden = true; await enter(); } catch (x) { b.disabled = false; toast(x.message); } }
  if (id === 'typed') typed($('#paste').value);
  if (id === 'review') savePicks();
  if (id === 'lend') { const l = {to: clean($('#l-to').value, 80), since: $('#l-on').value, due: $('#l-due').value}; if (!l.to) return; if (l.due && l.due < l.since) { toast('The return date is before the loan date.'); return; } const bid = top().id; if (await patch(bid, {loan: l})) { lending = false; if (top()?.id === bid) draw(); toast('Loan saved'); } }
  if (id === 'edit') {
    if (isThesis(draft) && S.noTheses) { toast(NEED_THESES); return; } if (isThesis(draft) && draft.thesis?.doi && !Find.doi(draft.thesis.doi)) { toast('A DOI starts with 10., for example 10.1234/56789.'); return; }
    if (!draft.title.trim()) return; const n = draft.isbn ? isbnOk(draft.isbn) : ''; if (draft.isbn && !n) { toast('That ISBN has a wrong digit. Please check it or leave it empty.'); return; }
    if (draft.year && !/^\d{4}$/.test(draft.year)) { toast('Please give the year as four digits.'); return; }
    const {source, id: old, about, aboutFrom, was, wasR, ...x} = draft, writer = writers(draft)[0], bid = old || newId(), data = {...x, ...tidy({...x, isbn: n}), notes: String(x.notes || '').trim().slice(0, 3000)}; if (data.want) data.shelf = ''; data.added ||= today();
    if (old) { if (!data.cover) delete data.cover; if (data.summary === (was || '')) { delete data.summary; delete data.summaryFrom; } if (data.reviews === (wasR || '')) delete data.reviews; } // a photo may have filled these in meanwhile
    const btn = $('.foot .btn', e.target); btn.disabled = true; let ok;
    if (old) { ok = await patch(old, Object.fromEntries(Object.entries(data).filter(([k]) => !['readers', 'loan', 'loans', 'played'].includes(k)))); } else ok = await put(bid, data);
    if (!ok) { btn.disabled = false; return; }
    if (writer && better(about, aboutFrom, home.authors?.[writer]?.about, home.authors?.[writer]?.from)) await save(() => S.author(writer, {about, from: aboutFrom}));
    if (!old) later([bid]);
    draft = null; ui.paste = ''; if (old) { stack.pop(); if (top()?.v !== 'book') stack = []; } else { stack = []; ui.tab = data.want ? 'wish' : 'library'; ui.kind = data.kind; ui.f = {}; ui.q = ''; } draw(); scrollTo(0, 0); toast('Saved');
  }
  if (id === 'newshelf') { const name = clean($('#ns').value, 60); if (!name) return; if (shelves().some(s => fold(s.name) === fold(name))) { toast('That shelf is already there.'); return; } if (await save(() => S.shelf({id: newId(), name, sort: shelves().length}))) { drawSettings(); $('#ns').focus(); } }
});

/* ---- start ---- */
function changed() { const t = top(); if (!t) { if ($('#results')) results(); } else if (t.v === 'book' && !lending) { const y = scrollY, typing = $('#piecename')?.value; drawBook(t.id); if (typing) $('#piecename').value = typing; if (scrollY !== y) scrollTo(0, y); } else if (G.live.includes(t.v) || Q.live.includes(t.v)) { const y = scrollY; draw(); scrollTo(0, y); } else if (MU.live.includes(t.v)) { if (TL.typing()) return; const y = scrollY; draw(); scrollTo(0, y); } else if (TL.live.includes(t.v)) { if (TL.typing()) return; const y = scrollY; draw(); scrollTo(0, y); } else if (t.v === 'missing' && !hunt) { const y = scrollY; drawMissing(); scrollTo(0, y); } }
let turn = 0;
async function refresh() {
  const n = ++turn; let d; try { d = await S.load(); } catch (e) { if (!ready) throw e; return; }
  if (n !== turn) return;                                     // a newer answer is on its way
  books = d.books; home = {people: d.people, shelves: d.shelves, authors: d.authors, rounds: d.rounds || [], quotes: d.quotes || [], tools: d.tools || null}; ready = true; changed();
  if (!thesesRan) { thesesRan = true; const l = books.filter(b => isThesis(b) && thin(b) && !tried.has(b.id)).map(b => b.id); if (l.length) setTimeout(() => later(l), 1500); }
  if (!yearsRan) setTimeout(() => fillYears().catch(e => console.warn(e)), 3000);
  if (!sharp) { sharp = true; S.sharpen().then(ok => { if (ok) changed(); }).catch(e => console.warn(e)); }
}
let sharp = false;
const door = inner => { app.innerHTML = `<header class="top"><div class="wrap row" style="display:flex"><h1>Our Library</h1>${window.FamilyApps ? `<button class="icon" data-a="apps" aria-label="Our apps">${LINES}</button>` : ''}</div></header><main class="page">${inner}</main>`; };
// Links from the family home page and from labels: ?item=<id>, ?shelf=<id>, ?tool=<id> or ?place=<id>
let wanted = null; try { const p = new URLSearchParams(location.search), id = p.get('item') || p.get('shelf') || p.get('tool') || p.get('place') || ''; if (/^[\w-]{1,60}$/.test(id)) { wanted = {v: p.has('item') ? 'book' : p.has('tool') ? 'tool' : p.has('place') ? 'toolplace' : 'shelf', id, from: p.get('from') === 'home', at: ['highlights', 'ideas'].includes(p.get('at')) ? p.get('at') : ''}; history.replaceState(null, '', location.pathname); }
  else if (p.has('highlights')) { wanted = {v: 'quotes', from: p.get('from') === 'home'}; history.replaceState(null, '', location.pathname); } } catch { /* a normal start */ }
const fill = d => { books = d.books; home = {people: d.people, shelves: d.shelves, authors: d.authors, rounds: d.rounds || [], quotes: d.quotes || [], tools: d.tools || null}; ready = true; };
async function enter() {
  const old = await S.saved();
  if (old && old.people.some(p => p.id === S.me)) { // the saved copy first, the newest version right after it
    fill(old); begin();
    (async () => { if (!(await window.Offline.within(S.session(), 9000))) { await window.Offline.clear(); location.reload(); return; } await refresh(); if (!S.offline && !people().some(p => p.id === S.me)) location.reload(); })().catch(e => { if (window.Offline.isNet(e)) window.Offline.say('No internet. You see the saved copy.'); });
    return;
  }
  try { await refresh(); } catch (e) { door(`<h2>${e.need ? 'Almost there' : 'Could not load'}</h2><p>${h(e.message)}</p><button class="btn" onclick="location.reload()">Try again</button>`); return; }
  if (!people().some(p => p.id === S.me)) { door('<h2>No access yet</h2><p>You are signed in, but this account may not use Our Library. The person who manages the family can change that.</p><button class="btn second" data-a="signout">Sign out</button>'); return; }
  begin();
}
function begin() {
  if (wanted) { const {from, at, ...w} = wanted; wanted = null; if (at) setTimeout(() => $('#' + at)?.scrollIntoView({block: 'start'}), 60); if (/^tool/.test(w.v)) ui.kind = 'tool'; if (w.v === 'tool' && MU.has(w.id)) { w.v = 'museum'; ui.kind = 'museum'; } if (w.v === 'book' && !byId(w.id) || w.v === 'tool' && !TL.has(w.id) || w.v === 'toolplace' && !TL.place(w.id)) toast('This item is no longer there.'); else { stack = [w]; homeward = from; } }
  draw();
}
(async () => {
  if (window.Offline.uid(window.APP_CONFIG.supabaseUrl) && await S.saved()) return enter();
  let inside = false; try { inside = await S.session(); } catch (e) { toast(e.message); }
  if (inside) return enter();
  door('<form id="login" style="display:grid;gap:16px"><p>Use the same email and password as in Our Recipes.</p><label class="f">Email<input id="email" type="email" autocomplete="username" required></label><label class="f">Password<input id="password" type="password" autocomplete="current-password" required></label><button class="btn">Sign in</button></form>');
})();
// Fetch changes made on the other phone when the library comes back into view.
document.addEventListener('visibilitychange', () => { if (!document.hidden && ready && !busy && !hunt) refresh(); });
}
