// The front door of the family apps: what matters today, one search over everything, and the apps this person may use.
(function () {
  'use strict';
  const cfg = window.APP_CONFIG, sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey), app = document.getElementById('app'), $ = s => document.querySelector(s);
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const fold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const I = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICO = { find: I('M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M20.5 20.5L16 16'), go: I('M9 5l7 7-7 7'), cart: I('M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01'), book: I('M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12'), game: I('M4 4h16v16H4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01'), dish: I('M4 12h16a8 8 0 0 1-16 0zM3 20h18M9 8V5M15 8V5'), spark: I('M12 3l2.2 6.300L20.500 12l-6.300 2.700L12 21l-2.200-6.300L3.500 12l6.300-2.700z'), back: I('M20 12H5M11 5l-7 7 7 7'), jar: I('M7 4h10v4H7zM8 8c-2 2-2 3-2 5v7h12v-7c0-2 0-3-2-5') };
  const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const today = () => iso(new Date()), day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const kept = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  async function all(table, cols, order) { const out = []; for (let i = 0; ; i += 1000) { let q = sb.from(table).select(cols); for (const o of order) q = q.order(o); const rows = ok(await q.range(i, i + 999)); out.push(...rows); if (rows.length < 1000) return out; } }
  let ai = null, saved = null, me = null, menu = null, R = null, L = null, q = '', cap = 6, failed = [], turn = 0;
  const can = id => !!menu?.apps?.some(a => a.id === id);
  const RECIPES = '/family-recipes/?from=home&open=', LIB = '/family-recipes/library/?from=home&';

  // ---------- fetching ----------
  async function recipes() {
    const [recipes, stock, plan, rows, meals, names] = await Promise.all([all('recipes', 'id,title,minutes,servings,ingredients,photo_path,category,cuisine,tags', ['id']), all('stock', '*', ['en', 'id']), all('plan', '*', ['created_at', 'recipe_id']), all('groceries', '*', ['key']), all('meals', '*', ['day', 'created_at']), all('ingredient_names', '*', ['en'])]);
    const T = window.RecipeText, P = window.Pantry; T.learn(names.map(n => [n.en, n.nl])); P.build(names);
    // The same rules as the grocery list in Our Recipes.
    let buy = null;
    try {
      const key = s => { const m = s && P.exact(s); return (m ? m.en : s || '').trim().toLowerCase(); }, home = new Map();
      const put = (k, s, swap) => { const rank = (swap ? 2 : 0) + (s.status === 'low' ? 1 : 0), o = home.get(k); if (k && (!o || rank < o.rank)) home.set(k, { s, swap, rank }); };
      for (const s of stock) if (s.status === 'in' || s.status === 'low') { put(key(s.counts), s, false); put(key(s.swap), s, true); }
      const end = new Date(); end.setDate(end.getDate() + (+kept('reach') === 14 ? 13 : 6)); const last = iso(end);
      buy = window.Groceries.build({ plan: [...plan, ...meals.filter(m => m.recipe_id && m.day >= today() && m.day <= last)], recipes, stock, rows, stockFor: k => home.get(k), keyOf: key, P, T }).items.filter(x => !x.done);
    } catch (e) { console.error(e); }
    const order = ['dinner', 'lunch', 'breakfast'], meal = meals.filter(m => m.day === today()).sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot)), dish = meal[0] && recipes.find(r => r.id === meal[0].recipe_id);
    // The cover: tonight's dish when it has a photo, otherwise another good one every day.
    const n = Math.floor(Date.now() / 864e5), mix = r => { let x = n; for (const c of String(r.id)) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
    const some = [...(dish?.photo_path ? [dish] : []), ...recipes.filter(r => r.photo_path && r !== dish && r.category !== 'Ideas').sort((a, b) => (b.category === 'Main') - (a.category === 'Main') || mix(a) - mix(b)).slice(0, 14)];
    let url = {}, raw = {}; try { ({ out: url, raw } = await window.Photos.links(sb, some.map(r => r.photo_path))); } catch (e) { console.error(e); }
    return { recipes, stock, buy, meal, dish, photo: dish?.photo_path ? url[dish.photo_path] || '' : '', front: some.filter(r => url[r.photo_path]).map(r => ({ id: r.id, title: r.title, minutes: r.minutes, url: url[r.photo_path], raw: raw[r.photo_path] || url[r.photo_path] })), low: stock.filter(s => s.status === 'low').length };
  }
  async function library() {
    const [items, shelves] = await Promise.all([all('library_items', 'id,kind,title,authors,series,shelf_id,wish,loan,min_players,max_players,minutes,cover_url,removed_at', ['id']), all('library_shelves', 'id,name,removed_at', ['sort', 'id'])]);
    if (items.some(x => x.kind === 'game')) { const { data } = await sb.from('library_items').select('id,game').eq('kind', 'game'); for (const g of data || []) { const x = items.find(y => y.id === g.id); if (x) x.inside = ((g.game || {}).inside || []).flatMap(u => [u.name, u.nl]).filter(Boolean).join(' '); } } // the games inside a box; nothing when that update has not run
    const n = await sb.from('game_nights').select('*').eq('day', today()); // error: the database update has not run yet
    const n0 = Math.floor(Date.now() / 864e5), mine = items.filter(x => !x.removed_at && !x.wish && x.kind !== 'game' && x.cover_url).sort((a, b) => String(b.cover_url).startsWith('photo:') - String(a.cover_url).startsWith('photo:')), own = mine.filter(x => x.cover_url.startsWith('photo:')), from = own.length > 2 ? own : mine, three = from.length > 2 ? [0, 1, 2].map(i => from[(n0 * 3 + i) % from.length]) : from;
    let url = {}; try { url = (await window.Photos.links(sb, three.filter(x => x.cover_url.startsWith('photo:')).map(x => x.cover_url.slice(6)))).out; } catch (e) { console.error(e); }
    const covers = [...new Set(three)].map(x => x.cover_url.startsWith('photo:') ? url[x.cover_url.slice(6)] : /^https:\/\/(books\.google\.com|covers\.openlibrary\.org)\//.test(x.cover_url) ? x.cover_url : '').filter(Boolean);
    const picks = await choose(items.filter(x => !x.removed_at)).catch(e => { console.error(e); return []; });
    return { picks, covers, items: items.filter(x => !x.removed_at), shelves: shelves.filter(x => !x.removed_at), night: n.error ? null : n.data };
  }
  // Something from our own shelves every day. A highlight comes back after 1, 3, 7, 16… days, because that is how it stays in your head; on other days it is a book you have not read, or an older highlight.
  const AGAIN = [1, 3, 7, 16, 35, 80, 180, 365, 730];
  async function choose(items) {
    const [q0, m0, k0] = await Promise.all([sb.from('library_quotes').select('*').order('id'), sb.from('library_marks').select('item_id,status').eq('user_id', uid), sb.from('library_items').select('id,ideas').neq('ideas', '[]')]); // an error: the database update has not run yet
    const t0 = new Date(today() + 'T12:00'), n = Math.round(t0 / 864e5), of = id => items.find(x => x.id === id), mix = id => { let x = n; for (const ch of String(id)) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0; return x; }, by = (a, b) => mix(a.id) - mix(b.id);
    const age = r => { const d = new Date(r.at); d.setHours(12, 0, 0, 0); return Math.round((t0 - d) / 864e5); }, ideas = (k0.error ? [] : k0.data).flatMap(r => (Array.isArray(r.ideas) ? r.ideas : []).map(x => ({ id: r.id + x.id, item_id: r.id, idea: x.t || x.d, more: x.t ? x.d : '', page: x.p, at: x.at }))), qs = [...(q0.error ? [] : q0.data), ...ideas].filter(r => !r.removed_at && of(r.item_id) && age(r) > 0).sort(by), due = qs.filter(r => AGAIN.includes(age(r))), rest = qs.filter(r => !due.includes(r));
    const seen = new Set((m0.error ? [] : m0.data).filter(x => x.status).map(x => x.item_id)), free = items.filter(x => x.kind !== 'game' && !x.wish && !x.loan && !seen.has(x.id)).sort(by), nice = free.filter(x => x.cover_url), bs = (nice.length > 4 ? nice : free).slice(0, 5);
    const list = [...due.slice(0, 3)], a = rest.slice(0, 4), b = bs.slice(); if (n % 2 && a.length) list.push(a.shift()); while (a.length || b.length) { if (b.length) list.push(b.shift()); if (a.length) list.push(a.shift()); }
    if (!list.length) return []; const ids = [...new Set(list.map(x => x.item_id || x.id))], text = ok(await sb.from('library_items').select('id,summary').in('id', ids)), mine = ids.map(of).filter(x => String(x.cover_url).startsWith('photo:'));
    let url = {}; try { if (mine.length) url = (await window.Photos.links(sb, mine.map(x => x.cover_url.slice(6)))).out; } catch (e) { console.error(e); }
    return list.map(x => { const b = of(x.item_id || x.id), c = String(b.cover_url || ''); return { id: b.id, title: b.title, authors: b.authors, cover: c.startsWith('photo:') ? url[c.slice(6)] || '' : /^https:\/\/(books\.google\.com|covers\.openlibrary\.org)\//.test(c) ? c : '', ...(x.idea ? { idea: x.idea, more: x.more, page: x.page } : x.quote ? { quote: x.quote, page: x.page, note: x.note } : { about: brief(text.find(y => y.id === b.id)?.summary) }) }; });
  }
  const brief = (s, n = 190) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const cut = s.slice(0, n), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? ')); return end > 80 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…'; };
  let shown = 0;
  function pick() {
    const l = L?.picks || []; if (!l.length) return ''; const p = l[shown % l.length], say = p.quote || p.idea, href = h(LIB + 'item=' + p.id + (p.quote ? '&at=highlights' : p.idea ? '&at=ideas' : ''));
    return `<div id="pick"><h3>${say ? 'Worth remembering' : 'Today\u2019s book'}</h3><a class="${say ? 'say' : 'bk'}" href="${href}">${say ? `${p.idea ? `<span class="idea">${h(p.idea)}</span>${p.more ? `<span>${h(p.more)}</span>` : ''}` : `<q>${h(brief(p.quote, 420))}</q>`}<span class="src">${p.cover ? `<img src="${h(p.cover)}" alt="">` : ''}<span><b>${h(p.title)}</b><span class="soft">${h([p.authors, p.page && 'page ' + p.page].filter(Boolean).join(', '))}</span></span></span>` : `${p.cover ? `<img src="${h(p.cover)}" alt="">` : ''}<span><b>${h(p.title)}</b><span class="soft">${h(p.authors)}</span>${p.about ? `<span class="ab">${h(p.about)}</span>` : ''}</span>`}</a>${l.length > 1 ? '<button id="other">Show another</button>' : ''}</div>`;
  }
  async function load() {
    const n = ++turn, m = await sb.rpc('my_apps'); if (m.error) throw new Error(m.error.message);
    const mine = m.data, bad = [], part = async (id, fn) => { if (!mine.apps.some(a => a.id === id)) return null; try { return await fn(); } catch (e) { console.error(e); bad.push(id === 'recipes' ? 'Our Recipes' : 'Our Library'); return id === 'recipes' ? R : L; } };
    const who = mine.apps.some(a => a.id === 'recipes') ? sb.from('members').select('user_id,name') : sb.rpc('library_people');
    const runs = mine.admin ? sb.from('backup_runs').select('*').order('finished_at', { ascending: false }).limit(1) : { error: true };
    const use = mine.admin ? sb.rpc('ai_month') : { error: true }; // error: the database update has not run yet
    const [r, l, p, b, a] = await Promise.all([part('recipes', recipes), part('library', library), who, runs, use]);
    if (n !== turn) return; // a newer answer is on its way
    ai = a.error ? null : a.data; saved = b.error ? null : b.data[0] || {}; menu = { ...mine, apps: mine.apps.filter(a => a.id !== 'home') }; R = r; L = l; failed = bad; me = (p.data || []).find(x => x.user_id === uid) || me; window.FamilyApps.sync(sb);
    window.Offline.say(''); if (!bad.length) window.Offline.set('home', { me0: uid, ai, saved, menu, R, L, me });
  }

  // ---------- today ----------
  const row = (href, icon, title, sub, warn) => `<a class="row" href="${h(href)}">${ICO[icon]}<span><b>${h(title)}</b>${sub ? `<span class="soft${warn ? ' warn' : ''}">${h(sub)}</span>` : ''}</span>${ICO.go}</a>`;
  const SLOT = { breakfast: 'Breakfast today', lunch: 'Lunch today', dinner: 'Dinner tonight' }, time = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min';
  const play = g => [g.min_players ? (g.min_players === g.max_players || !g.max_players ? g.min_players : g.min_players + '–' + g.max_players) + ' players' : '', g.minutes ? g.minutes + ' min' : ''].filter(Boolean).join(', ');
  function now() {
    let out = '', rows = '';
    if (R) {
      const m = R.meal[0], more = R.meal.slice(1).map(x => ({ x, r: R.recipes.find(r => r.id === x.recipe_id) }));
      if (m) out += `<a class="dish" href="${h(R.dish ? RECIPES + 'recipe.' + R.dish.id : RECIPES + 'week')}"><span><span class="soft">${SLOT[m.slot] || 'Today'}</span><b lang="en">${h(R.dish ? R.dish.title : m.title)}</b>${R.dish?.minutes ? `<span class="soft">${time(R.dish.minutes)}</span>` : ''}</span>${R.photo ? `<span class="ph"><img class="rev" src="${h(R.photo)}" alt=""></span>` : ''}</a>`;
      else rows += row(RECIPES + 'week', 'dish', 'Nothing planned for tonight', 'Plan a meal');
      rows += more.map(({ x, r }) => row(r ? RECIPES + 'recipe.' + r.id : RECIPES + 'week', 'dish', r ? r.title : x.title, SLOT[x.slot])).join('');
      if (R.buy) rows += R.buy.length ? row(RECIPES + 'groceries', 'cart', `${R.buy.length} ${R.buy.length === 1 ? 'thing' : 'things'} to buy`, R.buy.slice(0, 3).map(x => x.en).join(', ') + (R.buy.length > 3 ? '…' : '')) : row(RECIPES + 'groceries', 'cart', 'Nothing to buy');
    }
    if (L) {
      const soon = new Date(); soon.setDate(soon.getDate() + 7); const due = L.items.filter(x => x.loan?.due && x.loan.due <= iso(soon)).sort((a, b) => a.loan.due < b.loan.due ? -1 : 1);
      rows += due.slice(0, 4).map(x => row(LIB + 'item=' + x.id, x.kind === 'game' ? 'game' : 'book', x.title, `Lent to ${x.loan.to}, ${x.loan.due < today() ? 'was due ' : x.loan.due === today() ? 'due today' : 'due '}${x.loan.due === today() ? '' : day(x.loan.due)}`, x.loan.due < today())).join('');
      const games = L.items.filter(x => x.kind === 'game' && !x.wish).sort((a, b) => a.title.localeCompare(b.title)), g = L.night && games.find(x => x.id === L.night[0]?.item_id);
      if (games.length && L.night) rows += `<div class="row pick">${ICO.game}<span><b>${g ? h(g.title) : 'Choose a game for tonight'}</b>${g ? `<span class="soft">${h(['Game tonight', play(g)].filter(Boolean).join(', '))}</span>` : ''}</span>${ICO.go}<select id="night" aria-label="Game for tonight"><option value="">No game</option>${games.map(x => `<option value="${h(x.id)}"${x === g ? ' selected' : ''}>${h(x.title)}${play(x) ? ' (' + h(play(x)) + ')' : ''}</option>`).join('')}</select></div>`;
    }
    return out + (rows ? `<div class="rows">${rows}</div>` : '') + pick();
  }

  // ---------- the covers ----------
  const LOOK = '/family-recipes/look/';
  function covers() {
    const t = new Date().getHours(), hi = t < 5 ? 'Good night' : t < 12 ? 'Good morning' : t < 18 ? 'Good afternoon' : 'Good evening', out = [], app = id => menu.apps.find(a => a.id === id && good(a.url));
    const say = (b, s, small) => `<div${small ? ' style="--ls:26px"' : ''}><b>${h(b)}</b>${s ? `<span>${h(s)}</span>` : ''}</div>`, go = (href, label) => `<a class="white tap" href="${h(href)}">${label}${ARROW}</a>`;
    const m = R?.meal[0], what = m ? R.dish?.title || m.title : '', buy = R?.buy?.length;
    out.push({ name: 'Home', fs: 'min(35.5vw,250px)', ink: '#7a1230', pic: `<img src="${LOOK}door.jpg?v=a80410" alt="">`, pos: '50% 100%', tone: '#cbb8ab', shade: 'linear-gradient(180deg,#3c081600 40%,#3c08168c 58%,#3c0816d9 76%,#28050ef2 100%)',
      said: say(hi + (me ? ', ' + me.name : ''), day(today())) + (R ? say(what ? what + (m.slot === 'dinner' ? ' tonight' : ' today') : 'What shall we eat tonight?', buy ? buy + (buy === 1 ? ' thing' : ' things') + ' still to buy' : '', true) + go(m && R.dish ? RECIPES + 'recipe.' + R.dish.id : RECIPES + 'week', what ? 'See the recipe' : 'Plan a meal') : '') });
    if (R && app('recipes')) { const f = R.front?.[chosen] || R.front?.[0]; out.push({ name: 'Recipes', fs: 'min(27vw,200px)', pic: f ? '<img alt="" data-front>' : '', tone: '#14342b', shade: 'linear-gradient(180deg,#0a0604b8 0%,#0a060433 34%,#0a060400 52%,#0a0604db 80%,#0a0604 100%)', said: `<div id="dish">${dishLine(f)}</div>` + go(app('recipes').url, 'Open Our Recipes') }); }
    if (L && app('library')) { const n = L.items.filter(x => x.kind !== 'game' && x.kind !== 'thesis' && !x.wish).length, th = L.items.filter(x => x.kind === 'thesis' && !x.wish).length, g = L.items.filter(x => x.kind === 'game' && !x.wish).length; out.push({ name: 'Library', fs: 'min(29.500vw,215px)', pic: `<div class="scene"><img src="${LOOK}table.jpg?v=a80410" alt="" style="width:100%;height:100%;object-fit:cover"><div class="books">${(L.covers || []).map(u => `<img src="${h(u)}" alt="">`).join('')}</div></div>`, tone: '#3b1c12', shade: 'linear-gradient(180deg,#3b1c12c9 0%,#3b1c1266 26%,#28120a00 44%,#28120a00 56%,#210e08eb 80%,#210e08 100%)', said: say(n ? `${n} ${n === 1 ? 'book' : 'books'} at home` : 'Fill the first shelf', g || th ? 'And ' + [th ? `${th} PhD ${th === 1 ? 'thesis' : 'theses'}` : '', g ? `${g} ${g === 1 ? 'game' : 'games'} for a long evening` : ''].filter(Boolean).join(', ') : '') + go(app('library').url, 'Open Our Library') }); }
    if (app('labels')) out.push({ name: 'Labels', fs: 'min(32.500vw,230px)', pic: `<img src="${LOOK}jars.jpg?v=a80410" alt="">`, tone: '#2a2f1c', shade: 'linear-gradient(180deg,#2a2f1cc9 0%,#2a2f1c66 26%,#1e180c00 42%,#1e180c00 58%,#181108eb 80%,#181108 100%)', said: say('Every jar, dressed', 'Print a whole set in one go') + go(app('labels').url, 'Open Our Labels') });
    return out;
  }
  const ARROW = I('M4 12h16M14 6l6 6-6 6'), dishLine = f => `<b>${h(f ? f.title : 'What shall we cook?')}</b>${f?.minutes ? `<span>${time(f.minutes)}</span>` : ''}`;
  // A small photo does not fill a screen well, whatever was done to it, so the size of the original decides.
  let chosen = 0;
  function front(img, i) {
    const f = R?.front || []; if (!f.length) return; const use = k => { chosen = k; img.onerror = () => { img.onerror = null; img.src = f[k].raw; }; img.src = f[k].url; if ($('#dish')) $('#dish').innerHTML = dishLine(f[k]); };
    if (i >= f.length) return use(0); const p = new Image(), next = () => img.isConnected && front(img, i + 1);
    p.onerror = next; p.onload = () => { if (!img.isConnected) return; if (Math.min(p.naturalWidth, p.naturalHeight) < 590) next(); else use(i); }; p.src = f[i].raw;
  }
  let at = 0, held = false, clock = 0;
  function reel() {
    const box = $('.reel'), cs = [...box.children], dots = [...document.querySelectorAll('.dots button')], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = i => { at = i; cs.forEach((c, k) => c.classList.toggle('on', k === i)); dots.forEach((d, k) => k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')); $('.head').classList.toggle('dark', i === 0); };
    const go = i => box.scrollTo({ left: i * box.clientWidth, behavior: still ? 'auto' : 'smooth' });
    const img = $('[data-front]'); if (img) front(img, chosen < (R?.front || []).length ? chosen : 0);
    at = Math.min(at, cs.length - 1); if (at) box.scrollLeft = at * box.clientWidth; show(at);
    box.addEventListener('scroll', () => { const i = Math.round(box.scrollLeft / Math.max(1, box.clientWidth)); if (i !== at && cs[i]) show(i); }, { passive: true });
    for (const n of ['pointerdown', 'touchstart', 'wheel', 'focusin']) box.addEventListener(n, () => { held = true; }, { passive: true });
    dots.forEach((d, i) => d.onclick = () => { held = true; go(i); });
    clearInterval(clock); if (!still) clock = setInterval(() => { if (!held && !document.hidden && scrollY < 200 && !$('#seek') && !document.querySelector('family-apps') && cs.length > 1) go((at + 1) % cs.length); }, 7000);
  }
  addEventListener('resize', () => { const b = $('.reel'); if (b) b.scrollLeft = at * b.clientWidth; });

  // ---------- one search ----------
  function hits() {
    const ws = fold(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean); if (!ws.length) return null;
    const fits = parts => { const t = fold(parts.filter(Boolean).join(' ')); return ws.every(w => t.includes(w)); };
    const first = name => (a, b) => (fits([name(b)]) - fits([name(a)])) || name(a).localeCompare(name(b)), out = [];
    const put = (label, xs, draw) => { if (xs.length) out.push([label, xs, draw]); };
    if (R) {
      put('Recipes', R.recipes.filter(r => fits([r.title, r.category, r.cuisine, ...(r.tags || []), ...r.ingredients.map(i => i.head ? '' : [i.en, i.nl].join(' '))])).sort(first(r => r.title)), r => row(RECIPES + 'recipe.' + r.id, 'dish', r.title, [fits([r.title]) ? '' : 'Uses ' + [...new Set(r.ingredients.filter(i => !i.head && ws.some(w => fold([i.en, i.nl].join(' ')).includes(w))).map(i => i.en || i.nl))].slice(0, 2).join(', '), r.cuisine, r.minutes ? time(r.minutes) : ''].filter(x => x && x !== 'Uses ').join(' · ')));
      const ST = { in: 'In stock', low: 'Running low', out: 'Used up', check: 'To check' };
      put('Ingredients at home', R.stock.filter(s => fits([s.en, s.nl, s.brand, s.counts])).sort(first(s => s.en)), s => row(RECIPES + 'stock.' + s.id, 'jar', s.en, [ST[s.status], s.brand, s.frozen ? 'in the freezer' : ''].filter(Boolean).join(' · ')));
    }
    if (L) {
      const shelf = id => L.shelves.find(s => s.id === id)?.name, item = x => row(LIB + 'item=' + x.id, x.kind === 'game' ? 'game' : 'book', x.title, [x.kind === 'game' ? play(x) : x.authors, x.wish ? 'Wish list' : x.loan ? 'Lent to ' + x.loan.to : shelf(x.shelf_id)].filter(Boolean).join(' · '));
      for (const [k, label] of [['book', 'Books'], ['thesis', 'PhD theses'], ['game', 'Games']]) put(label, L.items.filter(x => x.kind === k && fits([x.title, x.authors, x.series, x.inside])).sort(first(x => x.title)), item);
      put('Shelves', L.shelves.filter(s => fits([s.name])), s => row(LIB + 'shelf=' + s.id, 'book', s.name, 'Shelf'));
    }
    return out;
  }
  function list() {
    const xs = hits(), el = $('#hits'); if (!el) return;
    if (!xs) { el.innerHTML = `<p class="soft">${R && L ? 'Search recipes, ingredients at home, books and games.' : R ? 'Search recipes and the ingredients at home.' : 'Search books and games.'}</p>`; return; }
    el.innerHTML = xs.length ? xs.map(([label, rows, draw]) => { const n = opened.has(label) ? 200 : cap; return `<section><h2>${label} <span class="soft">${rows.length}</span></h2><div>${rows.slice(0, n).map(draw).join('')}</div>${rows.length > n ? `<button class="soft" data-more="${label}" style="min-height:48px;text-decoration:underline;text-underline-offset:4px">Show ${n === 200 ? 'the first 200 only, type more to narrow' : 'all ' + rows.length}</button>` : ''}</section>`; }).join('') : `<p role="status">Nothing found for “${h(q)}”. Try one word, in English or Dutch.</p>`;
  }
  const keepQ = v => { q = v; try { sessionStorage.setItem('family-q', q); } catch { /* no storage */ } };
  function seek() {
    if ($('#seek')) return; const el = document.createElement('div'); el.id = 'seek'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Search everything');
    el.innerHTML = `<div><div class="find"><button data-close aria-label="Back">${I('M20 12H4.500M11 5.500 4.500 12l6.500 6.500')}</button><input id="q" type="search" enterkeyhint="search" placeholder="${R && L ? 'Recipe, book, game…' : R ? 'Recipe or ingredient…' : 'Book or game…'}" aria-label="Search everything" autocomplete="off" value="${h(q)}"></div><div id="hits"></div></div>`;
    app.append(el); document.documentElement.style.overflow = 'hidden'; list(); if (!q) $('#q').focus({ preventScroll: true });
  }
  function shut() { const el = $('#seek'); if (!el) return; el.remove(); document.documentElement.style.overflow = ''; keepQ(''); opened.clear(); $('#find')?.focus({ preventScroll: true }); }
  const opened = new Set();

  // ---------- Google AI: what it used this month, only for the one who manages the family ----------
  const usd = n => { n = +n || 0; return '$' + (n > 0 && n < 0.01 ? '0.01' : Number.isInteger(n) ? n : n.toFixed(2)); }, STUDIO = 'https://aistudio.google.com/billing';
  const HALT = { 402: 'The Google AI credits are used up', 429: 'Google AI is at its limit for now', 401: 'Google AI refused the key', 403: 'Google AI refused the last question' };
  const part = () => ai.credit > 0 ? Math.min(100, ai.cost / ai.credit * 100) : 0, bar = () => ai.credit > 0 ? `<i class="meter${part() >= 80 ? ' high' : ''}" aria-hidden="true"><i style="width:${Math.max(ai.cost > 0 ? 1.5 : 0, part())}%"></i></i>` : '';
  const often = n => n === 1 ? '1 question' : (+n).toLocaleString('en-GB') + ' questions';
  function aiRow() {
    if (!ai) return ''; const bad = ai.trouble && HALT[ai.trouble.status];
    return `<button class="row" id="aiopen">${ICO.spark}<span><b>${h(ai.credit > 0 ? `${usd(ai.cost)} of ${usd(ai.credit)} AI credit used` : `${usd(ai.cost)} of Google AI used`)}</b>${bar()}<span class="soft${bad ? ' warn' : ''}">${h(bad || (ai.credit === null ? 'Tap to fill in your monthly credit' : often(ai.times) + ' this month'))}</span></span>${ICO.go}</button>`;
  }
  function aiShow(msg) {
    $('#aibox')?.remove(); if (!ai) return; const month = new Date().toLocaleDateString('en-GB', { month: 'long' }), left = ai.credit - ai.cost, name = { recipes: 'Our Recipes', library: 'Our Library' };
    document.body.insertAdjacentHTML('beforeend', `<div id="aibox" role="dialog" aria-modal="true" aria-label="Google AI"><div><button class="tap" id="aiback" aria-label="Back">${ICO.back}</button><h2>Google AI</h2>
      <p class="big">${usd(ai.cost)}</p><p>${ai.credit > 0 ? `used in ${month}, of ${usd(ai.credit)} a month. ${left > 0 ? `About ${usd(left)} is left.` : 'The credit for this month is used.'}` : `used in ${month}.`}</p>${bar()}
      ${ai.trouble && HALT[ai.trouble.status] ? `<p class="warn" role="alert">${HALT[ai.trouble.status]}, ${new Date(ai.trouble.at).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.</p>` : ''}
      <h3>What it was used for</h3>${ai.jobs.length ? `<ul>${ai.jobs.map(j => `<li><span>${h(j.job[0].toUpperCase() + j.job.slice(1))}<small class="soft">${name[j.app]}, ${often(j.n)}</small></span><b>${usd(j.cost)}</b></li>`).join('')}</ul>` : '<p class="soft">Nothing yet this month.</p>'}
      ${ai.last_month != null ? `<p>Last month: ${usd(ai.last_month)}</p>` : ''}
      <form id="aiform"><label class="f">Your credit for a month, in dollars<input id="aicredit" inputmode="decimal" autocomplete="off" value="${ai.credit ?? ''}" placeholder="10"></label><button class="btn">Save</button><p role="status">${h(msg || '')}</p></form>
      <a class="real" href="${STUDIO}" target="_blank" rel="noopener">See your real balance at Google</a>
      <p class="soft">The apps count their own questions${ai.since ? ' since ' + new Date(ai.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : ''} and work out the cost with Google\u2019s prices, so this is an estimate. What you use in other Google apps is not in it. With a free key you pay nothing.${ai.no_price ? ` ${often(ai.no_price)} could not be priced.` : ''}</p></div></div>`);
    document.documentElement.style.overflow = 'hidden'; $('#aiback').onclick = aiShut; if (!msg) $('#aiback').focus();
    $('#aiform').onsubmit = async e => {
      e.preventDefault(); const f = e.target, say = f.querySelector('[role=status]'), n = Number($('#aicredit').value.trim().replace(',', '.').replace(/^\$/, '')); if (!$('#aicredit').value.trim() || !(n >= 0 && n <= 10000)) { say.textContent = 'Fill in a number, such as 10.'; return; }
      f.querySelector('.btn').disabled = true; let x; try { x = await sb.rpc('ai_set_credit', { dollars: n }); } catch (y) { x = { error: y }; }
      if (x.error) { f.querySelector('.btn').disabled = false; say.textContent = 'Not saved. Check your connection and try again.'; return; } ai.credit = n; draw(); aiShow('Saved.');
    };
  }
  function aiShut() { if (!$('#aibox')) return; $('#aibox').remove(); document.documentElement.style.overflow = ''; $('#aiopen')?.focus({ preventScroll: true }); }

  // ---------- Files: the Excel orders and PDFs of the home plans. They stand locked in files/, and the key comes from the database. ----------
  const unlocked = new Map(), KIND = { xlsx: ['Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], pdf: ['PDF', 'application/pdf'] }, ext = n => String(n).split('.').pop().toLowerCase();
  const weigh = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1000)) + ' kB', bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let papers = [];
  async function filesShow() {
    if ($('#filebox')) return; shut(); aiShut(); document.querySelector('family-apps')?.shadowRoot.querySelector('button').click();
    document.body.insertAdjacentHTML('beforeend', `<div id="filebox" role="dialog" aria-modal="true" aria-label="Files"><div><button class="tap" id="fileback" aria-label="Back">${ICO.back}</button><h2>Files</h2><div id="papers"><p role="status">Loading…</p></div></div></div>`);
    document.documentElement.style.overflow = 'hidden'; $('#fileback').onclick = () => { history.replaceState(null, '', location.pathname + location.search); filesShut(); }; $('#fileback').focus({ preventScroll: true });
    let r; try { r = await sb.from('house_files').select('*').order('sort').order('id'); } catch (e) { r = { error: e }; }
    const el = $('#papers'); if (!el) return;
    if (r.error) { el.innerHTML = '<p class="warn" role="alert">The files could not be loaded. Check your connection.</p><button class="btn">Try again</button>'; el.querySelector('.btn').onclick = () => { filesShut(); filesShow(); }; return; }
    papers = r.data; if (!papers.length) { el.innerHTML = '<p>There are no files for you yet.</p>'; return; }
    el.innerHTML = [...new Set(papers.map(f => f.room))].map(room => `<h3>${h(room)}</h3><ul>${papers.filter(f => f.room === room).map(f => `<li><button data-file="${h(f.id)}"><i class="kind ${ext(f.name)}" aria-hidden="true">${KIND[ext(f.name)]?.[0] || 'File'}</i><span><b>${h(f.name.replace(/\.[a-z]+$/i, ''))}</b><small class="soft">${h([f.about, weigh(f.size)].filter(Boolean).join(', '))}</small><small class="note" role="status"></small></span>${I('M12 4v11M7 10.500l5 5 5-5M5 20h14')}</button></li>`).join('')}</ul>`).join('');
  }
  function filesShut() { if (!$('#filebox')) return; $('#filebox').remove(); document.documentElement.style.overflow = ''; }
  async function unlock(f) {
    if (unlocked.has(f.path)) return unlocked.get(f.path);
    const r = await fetch('/family-recipes/files/' + f.path); if (!r.ok) throw new Error('file ' + r.status);
    const b = new Uint8Array(await r.arrayBuffer()), key = await crypto.subtle.importKey('raw', bytes(f.key), 'AES-GCM', false, ['decrypt']);
    const out = new File([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))], f.name, { type: KIND[ext(f.name)]?.[1] || 'application/octet-stream' });
    unlocked.set(f.path, out); return out;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-file]'); if (!b || b.disabled) return; const f = papers.find(x => x.id === b.dataset.file), say = b.querySelector('.note'); b.disabled = true; say.textContent = 'Getting the file…';
    try {
      const file = await unlock(f), touch = matchMedia('(pointer: coarse)').matches; say.textContent = '';
      if (touch && navigator.canShare?.({ files: [file] })) { // on a phone: open, print, send or keep it
        try { await navigator.share({ files: [file] }); } catch (x) { if (x.name === 'NotAllowedError') say.textContent = 'Ready. Tap once more to open it.'; else if (x.name !== 'AbortError') save(file); }
      } else { save(file); say.textContent = 'Saved in your downloads.'; }
    } catch (x) { console.error(x); say.textContent = 'This did not work. Check your connection and try again.'; }
    b.disabled = false;
  });
  function save(file) { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  const byHash = () => { if (!uid || !menu) return; if (location.hash === '#files' && can('files')) filesShow(); else filesShut(); };
  addEventListener('hashchange', byHash);

  // ---------- the page ----------
  const good = u => /^(\/[^\/]|https:\/\/)/.test(u) && !/["'<> ]/.test(u), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  // Only for the one who manages the family. saved: null when there is no backup set up, {} when it has not run yet.
  function backup() {
    if (!saved) return ['', false]; if (!saved.finished_at) return ['No backup has been made yet', true];
    const at = new Date(saved.finished_at), days = Math.floor((Date.now() - at) / 864e5), when = iso(at) === today() ? 'today at ' + at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : at.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    return days >= 3 ? [`No backup since ${when}. Look at the family-backup repository in GitHub, under Actions.`, true] : saved.note ? [`Backup made ${when}, but please look: ${saved.note}.`, true] : [`Last backup ${when}`, false];
  }
  const NAMES = { recipes: 'Recipes', library: 'Library', labels: 'Labels', ledger: 'Ledger', office: 'Office', shower: 'Shower', bedroom: 'Main bedroom', attic: 'Attic', shed: 'Shed', kitchen: 'Kitchen' }, title = a => String(a.name).replace('Home label printer', 'Our Labels').replace(/^Business cost.*ledger$/i, 'BTW ledger');
  const gem = a => NAMES[a.id] ? `<img class="gem" src="${LOOK}gold-${a.id}.png?v=a80410" alt="">` : `<span class="gem no" aria-hidden="true">${h([...title(a)][0] || '?')}</span>`, out = a => /^https/.test(a.url) ? ' target="_blank" rel="noopener"' : '';
  function draw() {
    const cs = covers(), as = menu.apps.filter(a => good(a.url)), y = scrollY, seeking = !!$('#seek'), warn = `${backup()[1] ? `<p class="warn">${h(backup()[0])}</p>` : ''}${failed.length ? `<p class="warn" role="alert">${failed.join(' and ')} could not be loaded. Check your connection.</p>` : ''}`;
    app.innerHTML = `<div id="covers"><div class="reel" tabindex="0" role="group" aria-label="Covers">${cs.map(c => `<section class="cov${c.ink ? ' lined' : ''}" aria-label="${c.name}" style="--fs:${c.fs};--tone:${c.tone};--shade:${c.shade};--name:${c.ink || '#fff'};--pos:${c.pos || '50% 50%'}">${c.pic}<span class="gloss"></span><h1 aria-label="${c.name}">${[...c.name].map((l, i) => `<span aria-hidden="true" style="--n:${i}">${l}</span>`).join('')}</h1><div class="said">${c.said}</div></section>`).join('')}</div>
      <div class="head dark"><button class="tap" id="menu" aria-label="Open the menu"><svg class="i" viewBox="0 0 32 24" aria-hidden="true"><path d="M2 6h28M2 17h18"/></svg></button>${R || L ? `<button class="tap" id="find" aria-label="Search everything">${I('M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13M15.500 15.500 21 21')}</button>` : ''}</div>${cs.length > 1 ? `<div class="dots">${cs.map(c => `<button aria-label="Show ${c.name}"><i></i></button>`).join('')}</div>` : ''}</div>
      ${warn || R || L || ai ? `<section id="today"><div class="wrap">${warn}${R || L ? `<h2 class="rev">Today</h2>${now()}` : ''}${ai ? `<div class="rows ai">${aiRow()}</div>` : ''}</div></section>` : ''}
      <section id="apps"><div class="wrap"><h2 class="rev" style="margin-bottom:14px">Our apps</h2>${as.map(a => `<a class="app tap" href="${h(a.url)}"${out(a)}>${gem(a)}<span><b>${h(title(a))}</b><span>${h(a.about)}</span></span>${ICO.go}</a>`).join('') || '<p>No apps have been chosen for you yet.</p>'}
      <div class="foot">${menu.admin ? '<a href="/family-recipes/people/">Who sees which app</a>' : ''}<button id="out">Sign out</button></div>${backup()[0] && !backup()[1] ? `<p class="soft">${h(backup()[0])}</p>` : ''}</div></section>
      ${as.length ? `<nav id="dock" aria-label="Our apps"><div>${as.slice(0, 5).map(a => `<a class="tap" href="${h(a.url)}"${out(a)}>${gem(a)}${h(NAMES[a.id] || title(a).slice(0, 10))}</a>`).join('')}</div></nav>` : ''}`;
    document.documentElement.style.overflow = $('#aibox') || $('#filebox') ? 'hidden' : ''; reel(); scrollTo(0, y); if ((seeking || q) && location.hash !== '#files') seek(); byHash();
  }
  app.addEventListener('input', e => { if (e.target.id === 'q') { keepQ(e.target.value); opened.clear(); list(); } });
  app.addEventListener('change', async e => { if (e.target.id !== 'night') return; const id = e.target.value, was = L.night; L.night = id ? [{ day: today(), item_id: id }] : []; draw(); const r = id ? await sb.from('game_nights').upsert({ day: today(), item_id: id }) : await sb.from('game_nights').delete().eq('day', today()); if (r.error) { L.night = was; draw(); $('#today .wrap').insertAdjacentHTML('beforeend', '<p class="warn" role="alert">The game was not saved. Try again.</p>'); } });
  app.addEventListener('click', async e => {
    const m = e.target.closest('[data-more]'); if (m) { opened.add(m.dataset.more); return list(); }
    if (e.target.closest('#other')) { shown++; $('#pick').outerHTML = pick(); $('#other').focus({ preventScroll: true }); return; } if (e.target.closest('#aiopen')) return aiShow(); if (e.target.closest('#menu')) return window.FamilyApps.open('front'); if (e.target.closest('#find')) return seek(); if (e.target.closest('[data-close]')) return shut();
    if (e.target.id === 'out') { await window.Offline.clear(); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); window.FamilyApps.forget(); try { sessionStorage.removeItem('family-q'); } catch { /* no storage */ } location.reload(); }
  });
  addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.closest('#pick')) e.target.remove(); }, true); // no empty place for a cover that does not load
  addEventListener('keydown', e => { if (e.key === 'Escape') { shut(); aiShut(); $('#fileback')?.click(); } });
  let uid = null;
  function login(msg) {
    document.documentElement.style.overflow = ''; app.innerHTML = `<div class="enter"><div></div><div><h1>Home</h1><form id="login"><p>Use the same email and password as in Our Recipes.</p><label class="f">Email<input id="email" type="email" autocomplete="username" required></label><label class="f">Password<input id="password" type="password" autocomplete="current-password" required></label><button class="btn">Sign in</button><p class="warn" role="alert">${h(msg || '')}</p></form></div></div>`;
    $('#login').onsubmit = async e => { e.preventDefault(); const b = $('.btn'); b.disabled = true; let r; try { r = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value }); } catch (x) { r = { error: x }; } if (r.error) { b.disabled = false; $('[role=alert]').textContent = /invalid login/i.test(r.error.message) ? 'The email or password is not right.' : 'Signing in did not work. Check your connection.'; return; } start(); };
  }
  async function start() {
    try {
      const Off = window.Offline, was = Off.uid(cfg.supabaseUrl), old = was && await Off.get('home');
      if (old && old.me0 === was) { // the saved copy first
        uid = was; ({ ai = null, saved, menu, R, L, me } = old); try { q = sessionStorage.getItem('family-q') || ''; } catch { /* no storage */ } draw();
        (async () => { const { session } = ok(await Off.within(sb.auth.getSession(), 9000)); if (!session) { await Off.clear(); return login(); } await load(); if (!['q', 'night'].includes(document.activeElement?.id)) draw(); })().catch(e => { if (Off.isNet(e) || !navigator.onLine) Off.say('No internet. You see the saved copy.'); else console.error(e); });
        return;
      }
      const { session } = ok(await sb.auth.getSession()); if (!session) return login(); uid = session.user.id;
      try { q = sessionStorage.getItem('family-q') || ''; } catch { /* no storage */ }
      await load(); draw();
    } catch (e) { app.innerHTML = `<div class="enter"><div></div><div><h1>Home</h1><p role="alert">${/my_apps/.test(e.message) ? 'Run family-access.sql in Supabase first.' : 'Could not load. Check your connection.'}</p><button class="btn" id="again">Try again</button></div></div>`; $('#again').onclick = () => location.reload(); }
  }
  start();
  // Coming back from an app or from the other phone: fetch again, but never under your fingers.
  const fresh = async () => { if (document.hidden || !uid || !menu) return; try { await load(); if (document.activeElement?.id === 'q' || document.activeElement?.id === 'night') return; draw(); } catch { /* offline: keep what is shown */ } };
  document.addEventListener('visibilitychange', fresh); addEventListener('pageshow', e => { if (e.persisted) fresh(); });
})();
