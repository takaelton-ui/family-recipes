// The front door of the family apps: what matters today, one search over everything, and the apps this person may use.
(function () {
  'use strict';
  const cfg = window.APP_CONFIG, sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey), app = document.getElementById('app'), $ = s => document.querySelector(s);
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const fold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const I = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICO = { find: I('M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M20.5 20.5L16 16'), go: I('M9 5l7 7-7 7'), cart: I('M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01'), book: I('M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12'), game: I('M4 4h16v16H4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01'), dish: I('M4 12h16a8 8 0 0 1-16 0zM3 20h18M9 8V5M15 8V5'), jar: I('M7 4h10v4H7zM8 8c-2 2-2 3-2 5v7h12v-7c0-2 0-3-2-5') };
  const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const today = () => iso(new Date()), day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const kept = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  async function all(table, cols, order) { const out = []; for (let i = 0; ; i += 1000) { let q = sb.from(table).select(cols); for (const o of order) q = q.order(o); const rows = ok(await q.range(i, i + 999)); out.push(...rows); if (rows.length < 1000) return out; } }
  let saved = null, me = null, menu = null, R = null, L = null, q = '', cap = 6, failed = [], turn = 0;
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
    let photo = ''; if (dish?.photo_path) photo = (await sb.storage.from('photos').createSignedUrls([dish.photo_path], 86400)).data?.[0]?.signedUrl || '';
    return { recipes, stock, buy, meal, dish, photo, low: stock.filter(s => s.status === 'low').length };
  }
  async function library() {
    const [items, shelves] = await Promise.all([all('library_items', 'id,kind,title,authors,series,shelf_id,wish,loan,min_players,max_players,minutes,removed_at', ['id']), all('library_shelves', 'id,name,removed_at', ['sort', 'id'])]);
    const n = await sb.from('game_nights').select('*').eq('day', today()); // error: the database update has not run yet
    return { items: items.filter(x => !x.removed_at), shelves: shelves.filter(x => !x.removed_at), night: n.error ? null : n.data };
  }
  async function load() {
    const n = ++turn, m = await sb.rpc('my_apps'); if (m.error) throw new Error(m.error.message);
    const mine = m.data, bad = [], part = async (id, fn) => { if (!mine.apps.some(a => a.id === id)) return null; try { return await fn(); } catch (e) { console.error(e); bad.push(id === 'recipes' ? 'Our Recipes' : 'Our Library'); return id === 'recipes' ? R : L; } };
    const who = mine.apps.some(a => a.id === 'recipes') ? sb.from('members').select('user_id,name') : sb.rpc('library_people');
    const runs = mine.admin ? sb.from('backup_runs').select('*').order('finished_at', { ascending: false }).limit(1) : { error: true };
    const [r, l, p, b] = await Promise.all([part('recipes', recipes), part('library', library), who, runs]);
    if (n !== turn) return; // a newer answer is on its way
    saved = b.error ? null : b.data[0] || {}; menu = mine; R = r; L = l; failed = bad; me = (p.data || []).find(x => x.user_id === uid) || me; window.FamilyApps.sync(sb);
    window.Offline.say(''); if (!bad.length) window.Offline.set('home', { me0: uid, saved, menu, R, L, me });
  }

  // ---------- today ----------
  const row = (href, icon, title, sub, warn) => `<a class="row" href="${h(href)}">${ICO[icon]}<span><b>${h(title)}</b>${sub ? `<span class="soft${warn ? ' warn' : ''}">${h(sub)}</span>` : ''}</span>${ICO.go}</a>`;
  const SLOT = { breakfast: 'Breakfast today', lunch: 'Lunch today', dinner: 'Dinner tonight' }, time = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min';
  const play = g => [g.min_players ? (g.min_players === g.max_players || !g.max_players ? g.min_players : g.min_players + '–' + g.max_players) + ' players' : '', g.minutes ? g.minutes + ' min' : ''].filter(Boolean).join(', ');
  function now() {
    let out = '';
    if (R) {
      const m = R.meal[0], more = R.meal.slice(1).map(x => ({ x, r: R.recipes.find(r => r.id === x.recipe_id) }));
      out += m ? `<a class="dish" href="${h(R.dish ? RECIPES + 'recipe.' + R.dish.id : RECIPES + 'week')}">${R.photo ? `<img src="${h(R.photo)}" alt="">` : ''}<span><span class="soft">${SLOT[m.slot] || 'Today'}</span><b>${h(R.dish ? R.dish.title : m.title)}</b>${R.dish?.minutes ? `<span class="soft">${time(R.dish.minutes)}</span>` : ''}</span></a>` : '';
      out += '<div>' + (m ? '' : row(RECIPES + 'week', 'dish', 'Nothing planned for tonight', 'Plan a meal'));
      out += more.map(({ x, r }) => row(r ? RECIPES + 'recipe.' + r.id : RECIPES + 'week', 'dish', r ? r.title : x.title, SLOT[x.slot])).join('');
      if (R.buy) out += R.buy.length ? row(RECIPES + 'groceries', 'cart', `${R.buy.length} ${R.buy.length === 1 ? 'thing' : 'things'} to buy`, R.buy.slice(0, 3).map(x => x.en).join(', ') + (R.buy.length > 3 ? '…' : '')) : row(RECIPES + 'groceries', 'cart', 'Nothing to buy');
    } else out += '<div>';
    if (L) {
      const soon = new Date(); soon.setDate(soon.getDate() + 7); const due = L.items.filter(x => x.loan?.due && x.loan.due <= iso(soon)).sort((a, b) => a.loan.due < b.loan.due ? -1 : 1);
      out += due.slice(0, 4).map(x => row(LIB + 'item=' + x.id, x.kind === 'game' ? 'game' : 'book', x.title, `Lent to ${x.loan.to}, ${x.loan.due < today() ? 'was due ' : x.loan.due === today() ? 'due today' : 'due '}${x.loan.due === today() ? '' : day(x.loan.due)}`, x.loan.due < today())).join('');
      const games = L.items.filter(x => x.kind === 'game' && !x.wish).sort((a, b) => a.title.localeCompare(b.title)), g = L.night && games.find(x => x.id === L.night[0]?.item_id);
      if (games.length && L.night) out += `<div class="row pick">${ICO.game}<span><b>${g ? h(g.title) : 'Choose a game for tonight'}</b>${g ? `<span class="soft">${h(['Game tonight', play(g)].filter(Boolean).join(', '))}</span>` : ''}</span>${ICO.go}<select id="night" aria-label="Game for tonight"><option value="">No game</option>${games.map(x => `<option value="${h(x.id)}"${x === g ? ' selected' : ''}>${h(x.title)}${play(x) ? ' (' + h(play(x)) + ')' : ''}</option>`).join('')}</select></div>`;
    }
    return out + '</div>';
  }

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
      for (const [k, label] of [['book', 'Books'], ['game', 'Games']]) put(label, L.items.filter(x => (x.kind === 'game') === (k === 'game') && fits([x.title, x.authors, x.series])).sort(first(x => x.title)), item);
      put('Shelves', L.shelves.filter(s => fits([s.name])), s => row(LIB + 'shelf=' + s.id, 'book', s.name, 'Shelf'));
    }
    return out;
  }
  function list() {
    const xs = hits(), el = $('#body'); if (!el) return;
    if (!xs) { el.innerHTML = body(); return; }
    el.innerHTML = xs.length ? xs.map(([label, rows, draw], i) => { const n = opened.has(label) ? 200 : cap; return `<section><h2>${label} <span class="soft">${rows.length}</span></h2><div>${rows.slice(0, n).map(draw).join('')}</div>${rows.length > n ? `<button class="soft" data-more="${label}" style="min-height:44px;justify-self:start;text-decoration:underline">Show ${n === 200 ? 'the first 200 only, type more to narrow' : 'all ' + rows.length}</button>` : ''}</section>`; }).join('') : `<p role="status">Nothing found for “${h(q)}”. Try one word, in English or Dutch.</p>`;
  }
  const opened = new Set();

  // ---------- the page ----------
  const good = u => /^(\/[^\/]|https:\/\/)/.test(u) && !/["'<> ]/.test(u), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  // Only for the one who manages the family. saved: null when there is no backup set up, {} when it has not run yet.
  function backup() {
    if (!saved) return ['', false]; if (!saved.finished_at) return ['No backup has been made yet', true];
    const at = new Date(saved.finished_at), days = Math.floor((Date.now() - at) / 864e5), when = iso(at) === today() ? 'today at ' + at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : at.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    return days >= 3 ? [`No backup since ${when}. Look at the family-backup repository in GitHub, under Actions.`, true] : saved.note ? [`Backup made ${when}, but please look: ${saved.note}.`, true] : [`Last backup ${when}`, false];
  }
  const body = () => `${backup()[1] ? `<p class="warn">${h(backup()[0])}</p>` : ''}${failed.length ? `<p class="warn" role="alert">${failed.join(' and ')} could not be loaded. Check your connection.</p>` : ''}${R || L ? `<section><h2>Today</h2>${now()}</section>` : ''}
    <section><h2>Our apps</h2>${menu.apps.length ? `<div class="apps">${menu.apps.filter(a => good(a.url)).map(a => `<a href="${h(a.url)}" style="--c:${hex(a.color, '#171112')};--k:${hex(a.ink, '#ffffff')}"${/^https/.test(a.url) ? ' target="_blank" rel="noopener"' : ''}><b>${h(String(a.name).replace('Home label printer', 'Our Labels'))}</b><span>${h(a.about)}</span></a>`).join('')}</div>` : '<p>No apps have been chosen for you yet.</p>'}</section>
    <div class="foot">${menu.admin ? '<a href="/family-recipes/people/">Who sees which app</a>' : ''}<button id="out">Sign out</button></div>${backup()[0] && !backup()[1] ? `<p class="soft">${h(backup()[0])}</p>` : ''}`;
  function draw() {
    const t = new Date().getHours(), hi = t < 5 ? 'Good night' : t < 12 ? 'Good morning' : t < 18 ? 'Good afternoon' : 'Good evening';
    app.innerHTML = `<header style="display:grid;gap:6px"><p class="soft">${day(today())}</p><h1>${hi}${me ? ', ' + h(me.name) : ''}</h1></header>${R || L ? `<label class="find">${ICO.find}<input id="q" type="search" placeholder="${R && L ? 'Search recipes, books, games' : R ? 'Recipes and ingredients' : 'Books and games'}" aria-label="Search everything" autocomplete="off" value="${h(q)}"></label>` : ''}<div id="body" style="display:grid;gap:28px"></div>`;
    list();
  }
  app.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; opened.clear(); try { sessionStorage.setItem('family-q', q); } catch { /* no storage */ } list(); } });
  app.addEventListener('change', async e => { if (e.target.id !== 'night') return; const id = e.target.value, was = L.night; L.night = id ? [{ day: today(), item_id: id }] : []; list(); const r = id ? await sb.from('game_nights').upsert({ day: today(), item_id: id }) : await sb.from('game_nights').delete().eq('day', today()); if (r.error) { L.night = was; list(); app.insertAdjacentHTML('beforeend', '<p class="warn" role="alert">The game was not saved. Try again.</p>'); } });
  app.addEventListener('click', async e => {
    const m = e.target.closest('[data-more]'); if (m) { opened.add(m.dataset.more); return list(); }
    if (e.target.id === 'out') { await window.Offline.clear(); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); window.FamilyApps.forget(); try { sessionStorage.removeItem('family-q'); } catch { /* no storage */ } location.reload(); }
  });
  let uid = null;
  function login(msg) {
    app.innerHTML = `<h1>Family</h1><form id="login"><p>Use the same email and password as in Our Recipes.</p><label class="f">Email<input id="email" type="email" autocomplete="username" required></label><label class="f">Password<input id="password" type="password" autocomplete="current-password" required></label><button class="btn">Sign in</button><p class="warn" role="alert">${h(msg || '')}</p></form>`;
    $('#login').onsubmit = async e => { e.preventDefault(); const b = $('.btn'); b.disabled = true; let r; try { r = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value }); } catch (x) { r = { error: x }; } if (r.error) { b.disabled = false; $('[role=alert]').textContent = /invalid login/i.test(r.error.message) ? 'The email or password is not right.' : 'Signing in did not work. Check your connection.'; return; } start(); };
  }
  async function start() {
    try {
      const Off = window.Offline, was = Off.uid(cfg.supabaseUrl), old = was && await Off.get('home');
      if (old && old.me0 === was) { // the saved copy first
        uid = was; ({ saved, menu, R, L, me } = old); try { q = sessionStorage.getItem('family-q') || ''; } catch { /* no storage */ } draw();
        (async () => { const { session } = ok(await Off.within(sb.auth.getSession(), 9000)); if (!session) { await Off.clear(); return login(); } await load(); if (!['q', 'night'].includes(document.activeElement?.id)) draw(); })().catch(e => { if (Off.isNet(e) || !navigator.onLine) Off.say('No internet. You see the saved copy.'); else console.error(e); });
        return;
      }
      const { session } = ok(await sb.auth.getSession()); if (!session) return login(); uid = session.user.id;
      try { q = sessionStorage.getItem('family-q') || ''; } catch { /* no storage */ }
      await load(); draw();
    } catch (e) { app.innerHTML = `<h1>Family</h1><p role="alert">${/my_apps/.test(e.message) ? 'Run family-access.sql in Supabase first.' : 'Could not load. Check your connection.'}</p><button class="btn" id="again">Try again</button>`; $('#again').onclick = () => location.reload(); }
  }
  start();
  // Coming back from an app or from the other phone: fetch again, but never under your fingers.
  const fresh = async () => { if (document.hidden || !uid || !menu) return; try { await load(); if (document.activeElement?.id === 'q' || document.activeElement?.id === 'night') return; draw(); } catch { /* offline: keep what is shown */ } };
  document.addEventListener('visibilitychange', fresh); addEventListener('pageshow', e => { if (e.persisted) fresh(); });
})();
