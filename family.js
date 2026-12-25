// The week planner, cookbooks, guest menus, cooking diary, votes, using things up, sharing and printing.
window.Family = function (c) {
  'use strict';
  const { S, db, ui, P, T, esc, $, $$, icon, bar, tabs, picture, face, member, score, time, go, back, again, home, top, toast, fail, ask, sheet, lists, reload, lacks, stocked, atHome, usage, itemKey, planned, kept, factor, root, NEED_SQL, CATS } = c;
  const K = window.Kitchen, SLOTS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
  const find = id => db.recipes.find(r => r.id === id), today = () => K.iso(new Date());
  const day = (s, o) => K.from(s).toLocaleDateString('en-GB', o), long = s => day(s, { weekday: 'long', day: 'numeric', month: 'long' });
  const near = s => s === today() ? 'Today' : s === K.iso(K.plus(new Date(), 1)) ? 'Tomorrow' : day(s, { weekday: 'long' });
  const ready = () => { if (!db.meals || !db.books || !db.diary || !db.votes) throw new Error(NEED_SQL); };
  const page = (title, extra, inner, tab) => `<div>${bar(title, extra)}<main class="page wide${tab ? ' tabbed' : ''}">${db.meals ? inner : `<p>${NEED_SQL}</p>`}</main>${tab ? tabs(tab) : ''}</div>`;
  const save = async (fn, msg) => { ready(); await fn(); await lists(); again(); if (msg) toast(msg); };
  const n = (x, one, many) => x + ' ' + (x === 1 ? one : many || one + 's');
  // One recipe on one line, with what you can do with it on the right.
  const line = (r, sub, right) => `<div class="ln" data-id="${esc(r.id)}"><button data-do="open" data-id="${esc(r.id)}"><span class="pic">${picture(r)}</span><span><b>${esc(r.title)}</b><small>${sub}</small></span></button>${right || ''}</div>`;
  const about = r => esc([r.category, r.cuisine, r.minutes ? time(r.minutes) : ''].filter(Boolean).join(', '));

  // ---------- meals ----------
  const reach = () => +kept('reach') === 14 ? 14 : 7;
  const mealsOn = d => (db.meals || []).filter(m => m.day === d).sort((a, b) => Object.keys(SLOTS).indexOf(a.slot) - Object.keys(SLOTS).indexOf(b.slot));
  const upcoming = () => { const a = today(), b = K.iso(K.plus(new Date(), reach() - 1)); return (db.meals || []).filter(m => m.recipe_id && m.day >= a && m.day <= b); };
  const nextMeal = id => (db.meals || []).filter(m => m.recipe_id === id && m.day >= today()).sort((a, b) => a.day < b.day ? -1 : 1)[0];
  const sizeOf = r => Math.min(99, Math.max(1, Math.round((r.servings || 1) * factor(r))));
  async function plan(r, d, slot) {
    await S.mealSave({ day: d, slot, recipe_id: r.id, servings: sizeOf(r) });
    if (planned(r.id)) await S.planDrop([r.id]); // it now has a day, so it is not counted twice
    if (wants(r.id).length) await S.votesClear([r.id]);
  }
  const wants = id => (db.votes || []).filter(v => v.recipe_id === id).map(v => v.user_id), both = id => db.members.length > 1 && wants(id).length >= db.members.length;
  const matches = () => [...new Set((db.votes || []).map(v => v.recipe_id))].filter(both).map(find).filter(Boolean);
  const lastMade = id => (db.diary || []).filter(x => x.recipe_id === id).sort((a, b) => a.made_on < b.made_on ? 1 : -1)[0];
  const recent = r => { const x = lastMade(r.id); return !!x && x.made_on > K.iso(K.plus(new Date(), -21)); };
  // Ideas for one kind of meal: what both want, then what fits, with something else every day.
  function ideas(slot, seed) {
    const at = new Date(); at.setHours({ breakfast: 8, lunch: 13, dinner: 18 }[slot]); const s = seed || Math.floor(Date.now() / 864e5);
    const mix = r => { let h = s; for (const ch of String(r.id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; h = Math.imul(h ^ h >>> 15, 2246822507) >>> 0; return h / 4294967296; };
    return db.recipes.filter(r => window.Season.fits(r, at) && r.ingredients.length).map(r => [r, wants(r.id).length * 4 + (score(r.id) || 0) / 2 + (r.photo_path ? 1 : 0) - (recent(r) ? 6 : 0) + frozenIn(r).length * 1.5 + mix(r) * 3]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }
  const frozen = () => (db.stock || []).filter(s => s.frozen && (s.status === 'in' || s.status === 'low'));
  function frozenIn(r) { const u = usage().of.get(r.id); return u ? frozen().filter(s => u.has(itemKey(s.counts) || s.en.toLowerCase())) : []; }

  const stepper = (act, id, text, less) => `<div class="step" data-id="${esc(id)}"><button data-do="${act}" data-d="-1" aria-label="Fewer" ${less ? 'disabled' : ''}>${icon('minus')}</button><span>${text}</span><button data-do="${act}" data-d="1" aria-label="More">${icon('plus')}</button></div>`;
  function picks(q, mode, args) {
    const only = r => !args.main || c.mainsOf(r).includes(args.main), w = T.norm(q || '').split(' ').filter(Boolean), hay = r => T.norm([r.title, r.category, r.cuisine, r.tags.join(' '), ...r.ingredients.map(i => i.en || '')].join(' '));
    const xs = w.length ? db.recipes.filter(r => { const h = hay(r); return w.every(x => h.includes(x)); }).sort((a, b) => T.norm(b.title).includes(w[0]) - T.norm(a.title).includes(w[0]) || a.title.localeCompare(b.title)) : mode === 'meal' ? ideas(args.slot) : [...db.recipes].sort((a, b) => a.title.localeCompare(b.title));
    const on = mode === 'book' ? new Set(db.inBook.filter(x => x.book_id === args.id).map(x => x.recipe_id)) : new Set();
    if (mode === 'book' && !w.length) xs.sort((a, b) => on.has(b.id) - on.has(a.id));
    { const keep = xs.filter(only); xs.splice(0, xs.length, ...keep); }
    return (xs.slice(0, 60).map(r => `<button class="pk" data-do="${mode === 'meal' ? 'mealadd' : 'bookadd'}" data-id="${esc(r.id)}" ${mode === 'book' ? `aria-pressed="${on.has(r.id)}"` : ''}><span class="pic">${picture(r)}</span><span><b>${esc(r.title)}</b><small>${both(r.id) ? 'You both want this. ' : ''}${about(r)}</small></span>${icon(on.has(r.id) ? 'check' : 'plus')}</button>`).join('') || '<p class="muted">Nothing found.</p>') + (xs.length > 60 ? '<p class="muted">Search to see more.</p>' : '');
  }

  const views = {
    week: ({ w }) => {
      const start = K.plus(K.monday(new Date()), (w || 0) * 7), days = [0, 1, 2, 3, 4, 5, 6].map(i => K.iso(K.plus(start, i))), t = today(), m = matches().filter(r => !nextMeal(r.id));
      const free = days.filter(d => d >= t && !mealsOn(d).some(x => x.slot === 'dinner'));
      return page('Week', '', `<div class="weekhead"><button class="icon" data-do="weekgo" data-d="-1" aria-label="Week before">${icon('back')}</button><b role="status">${w ? '' : 'This week, '}${day(days[0], { day: 'numeric', month: 'short' })} to ${day(days[6], { day: 'numeric', month: 'short' })}</b><button class="icon next" data-do="weekgo" data-d="1" aria-label="Week after">${icon('back')}</button></div>
        ${m.length ? `<section class="need"><h3>You both want</h3><div class="tags">${m.map(r => `<button data-do="plansheet" data-id="${esc(r.id)}">${icon('plus')}${esc(r.title)}</button>`).join('')}</div></section>` : ''}
        ${days.map(d => { const xs = mealsOn(d); return `<section class="day${d < t ? ' past' : ''}${d === t ? ' now' : ''}"><div class="row"><h2>${near(d)}<small>${day(d, { day: 'numeric', month: 'long' })}</small></h2><button class="link" data-do="mealpick" data-day="${d}" aria-label="Add a meal on ${long(d)}">Add</button></div>${xs.map(x => { const r = x.recipe_id && find(x.recipe_id), sub = SLOTS[x.slot] + (r ? r.servings ? ', serves ' + x.servings : x.servings > 1 ? ', ' + x.servings + ' ×' : '' : ''), more = `<button class="icon" data-do="mealmenu" data-id="${esc(x.id)}" aria-label="Change ${esc(r ? r.title : x.title)}">${icon('dots')}</button>`; return r ? line(r, sub, more) : `<div class="ln"><span class="txt"><b>${esc(x.title)}</b><small>${sub}</small></span>${more}</div>`; }).join('')}</section>`; }).join('')}
        ${free.length ? `<button class="btn second" data-do="weekfill">Suggest ${free.length === 1 ? 'a dinner' : free.length + ' dinners'} for the empty days</button>` : ''}<button class="btn" data-do="groceries">${icon('cart')}To the grocery list</button>`, 'week');
    },
    pick: a => { const b = a.mode === 'book' && db.books.find(x => x.id === a.id);
      return page(a.mode === 'meal' ? near(a.day) : b ? 'Add to ' + b.name : 'Add recipes', '', `${a.mode === 'meal' ? `<div class="seg three" role="group" aria-label="Which meal">${Object.entries(SLOTS).map(([k, l]) => `<button data-do="slot" data-k="${k}" aria-pressed="${a.slot === k}">${l}</button>`).join('')}</div>` : ''}<label class="search">${icon('search')}<input id="pq" type="search" enterkeyhint="search" aria-label="Search recipes" placeholder="Dish or ingredient" value="${esc(a.q || '')}"></label>
        ${a.mode === 'meal' ? '<button class="link" data-do="mealtext">Something without a recipe</button>' : ''}<div class="tags mains" role="group" aria-label="Main ingredient">${K.MAINS.filter(m => db.recipes.some(r => c.mainsOf(r).includes(m[0]))).map(m => `<button data-do="pickmain" data-k="${m[0]}" aria-pressed="${a.main === m[0]}">${esc(m[1])}</button>`).join('')}</div><div id="pl" class="pks">${picks(a.q, a.mode, a)}</div>${a.mode === 'book' ? '<div class="dock"><button class="btn" data-do="back">Done</button></div>' : ''}`); },

    books: () => {
      const tile = b => { const ids = db.inBook.filter(x => x.book_id === b.id).map(x => x.recipe_id), rs = ids.map(find).filter(Boolean), r = rs.find(x => db.photos[x.photo_path]) || rs[0];
        return `<article class="rc"><button class="open" data-do="book" data-id="${esc(b.id)}"><span class="pic">${r ? picture(r) : `<span class="plate">${icon('books')}</span>`}</span><b>${esc(b.name)}</b></button><div class="facts"><span>${n(rs.length, b.kind === 'menu' ? 'dish' : 'recipe', b.kind === 'menu' ? 'dishes' : 'recipes')}</span>${b.guests ? `<span>${n(b.guests, 'guest')}</span>` : ''}${b.serve_at ? `<span>${new Date(b.serve_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>` : ''}</div></article>`; };
      const group = (k, t, empty, btn) => { const xs = db.books.filter(b => b.kind === k); return `<section><div class="row"><h2>${t}</h2><button class="link" data-do="booknew" data-k="${k}">${btn}</button></div>${xs.length ? `<div class="list">${xs.map(tile).join('')}</div>` : `<p class="muted">${empty}</p>`}</section>`; };
      return page('Cookbooks', '', db.books ? group('book', 'Our cookbooks', 'Collect recipes that belong together, such as Christmas or Quick on weekdays.', 'New cookbook') + group('menu', 'Guest menus', 'Put several dishes together for guests. You get one grocery list and the time to start each dish.', 'New menu') : '');
    },
    book: ({ id }) => {
      const b = (db.books || []).find(x => x.id === id); if (!b) return page('Cookbook', '', '<p>This was removed.</p>');
      const rs = db.inBook.filter(x => x.book_id === id).map(x => find(x.recipe_id)).filter(Boolean), more = `<button class="icon" data-do="bookmenu" aria-label="Rename or delete">${icon('dots')}</button>`, add = `<button class="btn second" data-do="bookpick">${icon('plus')}Add ${b.kind === 'menu' ? 'dishes' : 'recipes'}</button>`;
      if (b.kind === 'book') return page(b.name, more, (rs.length ? `<div class="list">${rs.map(c.card).join('')}</div>` : '<p class="muted">No recipes yet.</p>') + add);
      const at = b.serve_at ? new Date(b.serve_at) : null, z = x => String(x).padStart(2, '0'), local = at ? `${K.iso(at)}T${z(at.getHours())}:${z(at.getMinutes())}` : '', plan_ = at ? K.schedule(rs, at) : null, clock = d => z(d.getHours()) + ':' + z(d.getMinutes());
      const drop = r => `<button class="icon" data-do="bookout" data-id="${esc(r.id)}" aria-label="Take ${esc(r.title)} off the menu">${icon('close')}</button>`;
      return page(b.name, more, `<div class="two menu"><div class="fld"><span>Guests</span>${stepper('guests', id, b.guests || 4)}</div><label>Dinner is at<input type="datetime-local" id="serveat" value="${local}"></label></div>
        <section><div class="row"><h2>${rs.length ? n(rs.length, 'dish', 'dishes') : 'Dishes'}</h2></div>${rs.length ? rs.map(r => line(r, about(r) + (r.servings ? '' : '. Number of servings not set'), drop(r))).join('') : '<p class="muted">No dishes yet.</p>'}</section>${add}
        ${rs.length ? `<section><h2>When to start</h2>${!at ? '<p class="muted">Fill in when dinner is, and the app works out when each dish has to start.</p>' : plan_.timed.length ? `<ol class="clock">${plan_.timed.map(x => `<li><b>${clock(x.start)}</b><span>${K.iso(x.start) === K.iso(at) ? '' : esc(x.start.toLocaleDateString('en-GB', { weekday: 'long' })) + ', '}${esc(x.r.title)}<small>${time(x.r.minutes)}</small></span></li>`).join('')}<li><b>${clock(at)}</b><span>Dinner</span></li></ol>` : ''}${at && plan_.untimed.length ? `<p class="muted">No time is set for ${esc(plan_.untimed.map(r => r.title).join(', '))}.</p>` : ''}</section><button class="btn" data-do="menubuy">${icon('cart')}Put it all on the grocery list</button>` : ''}`);
    },

    diary: () => {
      const xs = [...(db.diary || [])].sort((a, b) => a.made_on < b.made_on ? 1 : a.made_on > b.made_on ? -1 : 0).filter(x => find(x.recipe_id)); let m = '';
      return page('Cooking diary', '', xs.length ? xs.map(x => { const k = day(x.made_on, { month: 'long', year: 'numeric' }), h = k !== m ? `<h2>${m = k}</h2>` : ''; return h + line(find(x.recipe_id), long(x.made_on) + (x.note ? `<em>${esc(x.note)}</em>` : ''), `<button class="icon" data-do="diaryedit" data-id="${esc(x.id)}" aria-label="Change this entry">${icon('edit')}</button>`); }).join('') : '<p class="muted">Nothing here yet. After cooking, tap Finish or We made this, and add what you want to remember for next time.</p>');
    },
    votes: () => {
      const m = matches(), rest = [...new Set((db.votes || []).map(v => v.recipe_id))].filter(id => !both(id)).map(find).filter(Boolean), used = new Set([...m, ...rest].map(r => r.id)), more = ideas('dinner').filter(r => !used.has(r.id) && !nextMeal(r.id)).slice(0, 12);
      const heart = r => `<button class="icon want" data-do="want1" data-id="${esc(r.id)}" aria-pressed="${wants(r.id).includes(S.me)}" aria-label="I want ${esc(r.title)}">${icon('heart')}</button>`;
      return page('What shall we eat?', '', `<p class="muted">Each of you taps the heart. What you both want comes on top, ready for the week.</p>
        ${m.length ? `<section><h2>You both want</h2>${m.map(r => line(r, about(r), `<button class="link" data-do="plansheet" data-id="${esc(r.id)}">Plan</button>`)).join('')}</section>` : ''}
        ${rest.length ? `<section><h2>One vote so far</h2>${rest.map(r => line(r, 'Wanted by ' + esc(wants(r.id).map(id => (member(id) || {}).name || '').join(', ')), heart(r))).join('')}</section>` : ''}
        <section><h2>Ideas</h2>${more.map(r => line(r, about(r), heart(r))).join('')}</section>`);
    },
    useup: () => {
      const fresh = (db.stock || []).filter(s => !s.frozen && (s.status === 'in' || s.status === 'low') && /^(Vegetables|Fruit|Meat|Fish|Meat and fish|Dairy and eggs|Herbs|Fresh herbs)$/.test(s.grp)), key = s => itemKey(s.counts) || s.en.toLowerCase();
      const chip = s => `<button data-do="use" data-k="${esc(key(s))}" aria-pressed="${ui.use.has(key(s))}">${esc(s.en)}</button>`, known = new Set([...fresh, ...frozen()].map(key)), extra = [...ui.use].filter(k => !known.has(k));
      return page('Use it up', '', `<p class="muted">Tap what has to be finished, and see what you can cook with it.</p>
        <section><div class="row"><h2>In the freezer</h2>${frozen().length ? '<button class="link" data-do="freezerlist">Change</button>' : ''}</div><div class="tags">${frozen().map(chip).join('')}</div><form data-form="freezer" class="quick"><label class="search">${icon('snow')}<input name="line" maxlength="120" list="master2" aria-label="Add to the freezer" placeholder="Add to the freezer: chicken thighs…" autocomplete="off" enterkeyhint="done"></label></form></section>
        ${fresh.length ? `<section><h2>In the fridge and basket</h2><div class="tags">${fresh.map(chip).join('')}</div></section>` : ''}
        <section><h2>Something else</h2>${extra.length ? `<div class="tags">${extra.map(k => `<button data-do="use" data-k="${esc(k)}" aria-pressed="true">${esc((P.exact(k) || { en: k }).en)}</button>`).join('')}</div>` : ''}<form data-form="useup" class="quick"><label class="search">${icon('plus')}<input name="line" maxlength="80" list="master2" aria-label="Add an ingredient" placeholder="Half a cabbage, cream…" autocomplete="off" enterkeyhint="done"></label></form></section>
        <datalist id="master2">${P.all().map(x => `<option value="${esc(x.en)}">`).join('')}</datalist>
        <section id="used"><h2>${ui.use.size ? 'What you can cook' : 'Choose something first'}</h2>${useList()}</section>`);
    }
  };
  function useList() {
    if (!ui.use.size) return ''; const said = k => (P.exact(k) || { en: k }).en.toLowerCase();
    const xs = db.recipes.filter(r => r.category !== 'Ideas').map(r => { const u = usage().of.get(r.id); return [r, [...ui.use].filter(k => u.has(k)), u]; }).filter(x => x[1].length).sort((a, b) => b[1].length - a[1].length || lacks(a[0]).length - lacks(b[0]).length || a[0].title.localeCompare(b[0].title));
    return xs.length ? xs.slice(0, 40).map(([r, on]) => { const need = lacks(r).filter(x => !ui.use.has(x.k)).length; return line(r, 'Uses ' + esc(on.map(said).join(', ')) + (stocked() ? need ? '. Need ' + n(need, 'thing') : '. You have the rest' : '')); }).join('') + (xs.length > 40 ? `<p class="muted">${xs.length - 40} more. Choose another ingredient to narrow it down.</p>` : '') : '<p class="muted">No recipe uses this yet.</p>';
  }

  // ---------- what still needs work ----------
  const GAPS = { ing: ['No ingredients', r => !r.ingredients.some(i => !i.head)], steps: ['No method', r => !r.steps.length], amounts: ['No amounts', r => { const xs = r.ingredients.filter(i => !i.head); return xs.length > 1 && xs.filter(i => T.numbers(i.amount).length).length < xs.length / 3; }], photo: ['No photo', r => !r.photo_path], time: ['No time', r => !r.minutes], servings: ['No servings', r => !r.servings], sort: ['No category or cuisine', r => !r.category || !r.cuisine] };
  const SHORT = { ing: 'ingredients', steps: 'method', amounts: 'amounts', photo: 'photo', time: 'time', servings: 'servings', sort: 'category or cuisine' };
  const gaps = r => r.category === 'Ideas' ? [] : Object.keys(GAPS).filter(k => GAPS[k][1](r)), BIG = ['ing', 'steps', 'amounts'];
  const unfinished = () => db.recipes.filter(r => gaps(r).some(k => BIG.includes(k)));
  function stuff() { // every ingredient we cook with or have at home, once
    const m = new Map(); for (const [k, u] of usage().by) if (k !== 'water') m.set(k, { k, en: u.item.en, nl: u.item.nl, n: u.ids.length, home: '' });
    for (const s of db.stock || []) if (s.status !== 'out') { const k = itemKey(s.counts) || c.stockKey(s), o = m.get(k); if (o) o.home = o.home || s.id; else m.set(k, { k, en: s.en, nl: s.nl, n: 0, home: s.id, mine: c.stockKey(s) }); }
    return [...m.values()].sort((a, b) => b.n - a.n || a.en.localeCompare(b.en));
  }
  const BARE = { photo: ['No photo', x => !c.seen(x.k, x.mine)], shop: ['No shop link', x => !c.shopsOf(x.k).length], nl: ['No Dutch name', x => !x.nl] };
  views.todo = a => {
    const tab = a.tab || 'r', chips = (all, set, on) => `<div class="tags states" role="group" aria-label="What is missing">${[['', 'All', all], ...set].filter(x => !x[0] || x[2]).map(([k, l, n_]) => `<button data-do="todof" data-k="${k}" aria-pressed="${on === k}">${l}<small>${n_}</small></button>`).join('')}</div>`; let body;
    if (tab === 'r') {
      const own = db.recipes.filter(r => (a.who || 'all') === 'all' || r.owner_id === a.who), sets = Object.entries(GAPS).map(([k, x]) => [k, x[0], own.filter(r => gaps(r).includes(k)).length]), big = own.filter(r => gaps(r).some(k => BIG.includes(k))), xs = (a.k ? own.filter(r => gaps(r).includes(a.k)) : big).sort((p, q) => gaps(q).length - gaps(p).length || p.title.localeCompare(q.title)), whole = own.filter(r => r.category !== 'Ideas').length, links = c.linkOnly().length;
      const web = c.sites(), risky = web.filter(x => x.why).length;
      body = `${risky ? `<div class="warn"><p><b>${risky} ${risky === 1 ? 'website is' : 'websites are'} unsafe.</b> The links are blocked.</p><button class="btn" data-do="sites">Look and remove</button></div>` : ''}<div class="going"><b>${whole - big.length} of ${whole} recipes can be cooked from</b><i><span style="width:${Math.round(100 * (whole - big.length) / (whole || 1))}%"></span></i></div>
        <div class="chips" role="group" aria-label="Whose recipes">${[['all', 'All', ''], ...db.members.map(m => [m.user_id, m.name, face(m)])].map(([k, l, f]) => `<button data-do="todowho" data-k="${esc(k)}" aria-pressed="${(a.who || 'all') === k}">${f}${esc(l)}</button>`).join('')}</div>${chips(big.length, sets, a.k || '')}
        ${!a.k || a.k === 'steps' ? c.fillButton() : ''}
        ${links && (!a.k || a.k === 'ing') ? `<button class="btn second" data-do="links">${icon('link')}Complete ${links} with only a link</button>` : ''}<div>${xs.slice(0, a.more || 40).map(r => line(r, 'Missing: ' + gaps(r).map(k => SHORT[k]).join(', ') + (r.video_url && !r.steps.length ? '. Has a video' : ''), `<button class="icon" data-do="fix" data-id="${esc(r.id)}" aria-label="Edit ${esc(r.title)}">${icon('edit')}</button>`)).join('') || '<p>Nothing left here.</p>'}</div>${xs.length > (a.more || 40) ? `<button class="btn second" data-do="todomore">Show more</button>` : ''}${web.length ? `<button class="btn second" data-do="sites">Check the links to ${web.length} ${web.length === 1 ? 'website' : 'websites'}</button>` : ''}`;
    } else {
      const all = stuff(), miss = x => Object.keys(BARE).filter(k => BARE[k][1](x)), any = all.filter(x => miss(x).length), xs = a.k ? all.filter(x => miss(x).includes(a.k)) : any;
      body = `<div class="going"><b>${all.length - any.length} of ${all.length} ingredients are complete</b><i><span style="width:${Math.round(100 * (all.length - any.length) / (all.length || 1))}%"></span></i></div>${chips(any.length, Object.entries(BARE).map(([k, x]) => [k, x[0], all.filter(x[1]).length]), a.k || '')}<p class="muted">The ones you use most come first.</p>
        <div class="grp">${xs.slice(0, a.more || 40).map(x => `<div class="sk it">${c.picOrAdd(x.k, x.en, x.mine)}<button data-do="${x.mine ? 'stockitem' : 'item'}" ${x.mine ? `data-id="${esc(x.home)}"` : `data-k="${esc(x.k)}"`}><span><b>${esc(x.en)}</b><small>Missing: ${miss(x).map(k => ({ photo: 'photo', shop: 'shop link', nl: 'Dutch name' })[k]).join(', ')}</small></span><span class="n">${x.n ? n(x.n, 'recipe') : 'At home'}</span></button>${BARE.shop[1](x) ? `<a class="icon" href="https://www.ah.nl/zoeken?query=${encodeURIComponent(x.nl || x.en)}" target="_blank" rel="noopener noreferrer" aria-label="Find ${esc(x.en)} at Albert Heijn">${icon('search')}</a>` : ''}</div>`).join('') || '<p>Nothing left here.</p>'}</div>${xs.length > (a.more || 40) ? '<button class="btn second" data-do="todomore">Show more</button>' : ''}`;
    }
    return bar('To finish') + `<main class="page wide"><div class="seg" role="group" aria-label="Recipes or ingredients">${[['r', 'Recipes'], ['i', 'Ingredients']].map(([k, l]) => `<button data-do="todotab" data-k="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>${body}</main>`;
  };
  const gapBox = r => { const g = gaps(r); return g.length ? `<p class="gap"><span>Still missing: ${g.map(k => SHORT[k]).join(', ')}.</span> <button class="link" data-do="edit">Add</button></p>` : ''; };

  // ---------- small sheets ----------
  const slotNow = () => window.Season.meal(new Date());
  function planSheet(r) {
    ready(); let d = today(), slot = 'dinner'; const at8 = new Date(), at13 = new Date(); at8.setHours(8); at13.setHours(13);
    if (r.category === 'Breakfast') slot = 'breakfast'; else if (!window.Season.fits(r, (() => { const x = new Date(); x.setHours(18); return x; })()) && window.Season.fits(r, at13)) slot = 'lunch';
    if (slot === 'breakfast' || slot === 'lunch' && slotNow() === 'dinner') d = K.iso(K.plus(new Date(), slotNow() === 'breakfast' ? 0 : 1));
    const days = Array.from({ length: 14 }, (_, i) => K.iso(K.plus(new Date(), i)));
    sheet(`<h2>Plan this dish</h2><p>${esc(r.title)}</p><label>Day<select id="pday">${days.map(x => `<option value="${x}" ${x === d ? 'selected' : ''}>${near(x)}${x > days[1] ? ' ' + day(x, { day: 'numeric', month: 'short' }) : ''}${mealsOn(x).length ? ' (' + n(mealsOn(x).length, 'meal') + ')' : ''}</option>`).join('')}</select></label><label>Meal<select id="pslot">${Object.entries(SLOTS).map(([k, l]) => `<option value="${k}" ${k === slot ? 'selected' : ''}>${l}</option>`).join('')}</select></label><button class="btn" data-a="1">Put it in the week</button><button class="btn second" data-a="">Cancel</button>`, async (b, dlg) => {
      const x = $('#pday', dlg).value, k = $('#pslot', dlg).value; dlg.close(); if (!b.dataset.a) return;
      try { await save(() => plan(r, x, k), 'Planned for ' + near(x).toLowerCase().replace(/^\w+day$/, m => m[0].toUpperCase() + m.slice(1))); } catch (e) { fail(e); }
    });
  }
  function diarySheet(r, x) {
    ready();
    sheet(`<h2>${x ? 'Change this entry' : 'We made this'}</h2><p>${esc(r.title)}</p><label>Date<input type="date" id="dday" max="${today()}" value="${x ? x.made_on : today()}"></label><label>To remember for next time<textarea id="dnote" rows="3" maxlength="2000" placeholder="Less salt, or double the sauce">${esc(x ? x.note : '')}</textarea></label><button class="btn" data-a="save">Save</button>${x ? '<button class="btn plain" data-a="drop">Remove from the diary</button>' : ''}<button class="btn second" data-a="">Cancel</button>`, async (b, d) => {
      const a = b.dataset.a, made_on = $('#dday', d).value || today(), note = $('#dnote', d).value.trim(); d.close(); if (!a) return;
      try { await save(() => a === 'drop' ? S.diaryDrop(x.id) : S.diarySave({ ...(x ? { id: x.id } : {}), recipe_id: r.id, made_on, note }), a === 'drop' ? 'Removed' : 'Saved in the diary'); } catch (e) { fail(e); }
    });
  }
  function nameSheet(title, value, btn, done) {
    sheet(`<h2>${esc(title)}</h2><label>Name<input id="bname" maxlength="80" value="${esc(value)}" autocomplete="off"></label><button class="btn" data-a="1">${esc(btn)}</button><button class="btn second" data-a="">Cancel</button>`, async (b, d) => {
      const v = $('#bname', d).value.trim(); if (b.dataset.a && !v) { $('#bname', d).focus(); return; } d.close(); if (b.dataset.a) try { await done(v); } catch (e) { fail(e); }
    });
    $('#bname').focus();
  }
  function bookSheet(r) {
    ready(); const on = new Set(db.inBook.filter(x => x.recipe_id === r.id).map(x => x.book_id)), was = new Set(on);
    sheet(`<h2>Save in a cookbook</h2><p>${esc(r.title)}</p><div class="picks">${db.books.map(b => `<label><input type="checkbox" value="${esc(b.id)}" ${on.has(b.id) ? 'checked' : ''}><span>${esc(b.name)}${b.kind === 'menu' ? '<small>Guest menu</small>' : ''}</span></label>`).join('')}</div><label>${db.books.length ? 'Or a new cookbook' : 'Name of your first cookbook'}<input id="bnew" maxlength="80" placeholder="Christmas" autocomplete="off"></label><button class="btn" data-a="1">Save</button><button class="btn second" data-a="">Cancel</button>`, async (b, d) => {
      const now = new Set($$('input:checked', d).map(x => x.value)), name = $('#bnew', d).value.trim(); d.close(); if (!b.dataset.a) return;
      try { await save(async () => { if (name) now.add(await S.bookSave({ name, kind: 'book' })); for (const id of now) if (!was.has(id)) await S.bookPut(id, [r.id], true); for (const id of was) if (!now.has(id)) await S.bookPut(id, [r.id], false); }, 'Saved'); } catch (e) { fail(e); }
    });
  }
  function scaleSheet(r) {
    const xs = r.ingredients.map((i, k) => [i, k]).filter(([i]) => !('head' in i) && T.numbers(i.amount).length); if (!xs.length) { toast('This recipe has no amounts to work with.'); return; }
    // The unit shown is the unit you type in: grams stay grams, cups stay cups unless amounts are in metric.
    const shown = i => { const s = c.amt(i, 1).replace(/^.*[–-]\s?/, ''), m = s.match(/^([\d.,½¼¾⅓⅔⅛⅜⅝⅞/ ]+)\s*(.*)$/); return { v: m ? T.amount(m[1].trim()) : 0, u: m ? m[2] : '' }; };
    sheet(`<h2>Use what we have</h2><p>Choose one ingredient and fill in how much you have. All the others follow.</p><label>Ingredient<select id="sing">${xs.map(([i, k]) => `<option value="${k}">${esc(i.en || i.nl)} (${esc(c.amt(i, 1))})</option>`).join('')}</select></label><label><span>We have <i id="sunit"></i></span><input id="shave" type="text" inputmode="decimal" autocomplete="off"></label><button class="btn" data-a="1">Change the recipe</button><button class="btn second" data-a="">Cancel</button>`, (b, d) => {
      if (!b.dataset.a) { d.close(); return; }
      const s = shown(r.ingredients[+$('#sing', d).value]), v = T.amount($('#shave', d).value.trim()), k = v / s.v;
      if (!(k > 0) || !isFinite(k)) { $('#shave', d).focus(); return; }
      ui.k[r.id] = Math.min(50, Math.max(.02, k)); d.close(); again();
    });
    const tell = () => { $('#sunit').textContent = (u => u ? '(' + u + ')' : '(number)')(shown(r.ingredients[+$('#sing').value]).u); }; tell(); $('#sing').onchange = tell;
  }
  function mealSheet(m) {
    const r = m.recipe_id && find(m.recipe_id), days = Array.from({ length: 14 }, (_, i) => K.iso(K.plus(new Date(), i))); if (!days.includes(m.day)) days.unshift(m.day);
    sheet(`<h2>${esc(r ? r.title : m.title)}</h2><label>Day<select id="mday">${days.map(x => `<option value="${x}" ${x === m.day ? 'selected' : ''}>${near(x)} ${day(x, { day: 'numeric', month: 'short' })}</option>`).join('')}</select></label><label>Meal<select id="mslot">${Object.entries(SLOTS).map(([k, l]) => `<option value="${k}" ${k === m.slot ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${r ? `<label>${r.servings ? 'Servings' : 'How many times the recipe'}<input id="mserv" type="number" inputmode="numeric" min="1" max="99" value="${m.servings}"></label>` : ''}<button class="btn" data-a="save">Save</button>${r ? '<button class="btn second" data-a="made">We made this</button>' : ''}<button class="btn plain" data-a="drop">Take it off the week</button>`, async (b, d) => {
      const x = { id: m.id, day: $('#mday', d).value, slot: $('#mslot', d).value }; if (r) x.servings = Math.min(99, Math.max(1, Math.round(+$('#mserv', d).value) || 1)); d.close();
      try { if (b.dataset.a === 'made') diarySheet(r); else await save(() => b.dataset.a === 'drop' ? S.mealDrop(m.id) : S.mealSave(x), b.dataset.a === 'drop' ? 'Taken off the week' : 'Saved'); } catch (e) { fail(e); }
    });
  }

  // ---------- the oven ----------
  function ovenSheet(set) {
    const d = document.createElement('dialog'); d.className = 'oven'; let st = null, stopPoll = false, turn = null; const v = { heat: 'both', temp: 180, minutes: 0, ...(set || {}) }, base = v.temp, fan = v.fan || Math.max(30, base - 20);
    const say = (t, bad) => { const p = $('.say', d); if (p) { p.textContent = t || ''; p.classList.toggle('bad', !!bad); } };
    const read = () => { const t = $('[name=temp]', d), m = $('[name=min]', d); if (t) { v.temp = Math.round(+t.value) || 0; v.minutes = Math.round(+m.value) || 0; } };
    const left = s => s > 0 ? ', ' + time(Math.max(1, Math.round(s / 60))) + ' left' : '';
    function draw() {
      const head = `<header class="row"><h2>${st && st.linked ? esc(st.name || 'Oven') : 'Oven'}</h2><button type="button" class="icon" data-a="close" aria-label="Close">${icon('close')}</button></header>`;
      if (!st) { d.innerHTML = head + '<p class="say" role="status">Looking for the oven…</p>'; return; }
      if (st.error) { d.innerHTML = head + `<p>${esc(st.error)}</p><button class="btn" data-a="retry">Try again</button>${/set up/i.test(st.error) ? '' : '<button class="btn second" data-a="connect">Connect the oven</button>'}`; return; }
      if (st.code) { d.innerHTML = head + `<p>Open Home Connect, sign in with the account of your Home Connect app, and allow everything it asks.</p><p class="code">${esc(st.code)}</p><a class="btn" href="${esc(/^https:\/\/([\w-]+\.)*home-connect\.com\//.test(st.url) ? st.url : 'https://api.home-connect.com/security/oauth/device_verify')}" target="_blank" rel="noopener noreferrer">Open Home Connect</a><p class="say" role="status">${st.back ? 'Checking whether you have finished there…' : 'Waiting for you to finish there.'}</p><p class="muted">When you come back, the app connects by itself. This can take half a minute.</p>`; return; }
      if (st.pending) { d.innerHTML = head + '<p class="say" role="status">Waiting for Home Connect to confirm…</p><p class="muted">Have you approved everything there? Then stay here, it can take half a minute.</p><button class="btn second" data-a="connect">Start over</button>'; return; }
      if (!st.linked) { d.innerHTML = head + '<p>Connect your Bosch oven once. After that, this app can send the heating type, temperature and time to it.</p><button class="btn" data-a="connect">Connect the oven</button><p class="say" role="status"></p>'; return; }
      const r = st.running, news = !st.online ? 'The oven is not online. Check that it is on and connected to Wi-Fi.' : r ? `Now on${r.temp ? ' at ' + r.temp + ' °C' : ''}${left(r.left)}.` : st.door && st.door !== 'Closed' && st.door !== 'Locked' ? 'The door is open.' : 'Ready.';
      d.innerHTML = head + `<p class="now_">${news}</p>${r ? '<button class="btn danger" data-a="stop">Stop the oven</button>' : ''}${st.online ? `<fieldset><legend>Heating</legend><div class="seg">${[['both', 'Top and bottom'], ['hot', 'Hot air']].map(([k, l]) => `<button type="button" data-heat="${k}" aria-pressed="${v.heat === k}">${l}</button>`).join('')}</div></fieldset>
        <div class="two"><label>Temperature, °C<input name="temp" type="number" inputmode="numeric" min="30" max="275" step="5" value="${v.temp}"></label><label>Minutes<input name="min" type="number" inputmode="numeric" min="0" max="720" value="${v.minutes || ''}" placeholder="None"></label></div>
        <p class="muted">${set ? 'Hot air is set 20 °C lower, as most recipes are for top and bottom heat. ' : ''}Leave the minutes empty to preheat.</p>
        <button class="btn" data-a="send">Put it on the oven</button><button class="btn second" data-a="start" ${st.start ? '' : 'disabled'}>Start the oven now</button>${st.start ? '' : '<p class="muted">To start from here, first allow remote start on the oven itself. It switches off again after about a day.</p>'}` : '<button class="btn" data-a="retry">Try again</button>'}<p class="say" role="status"></p>`;
    }
    const load = async () => {
      st = null; draw(); const end = Date.now() + 300000, mine = turn = {};
      for (;;) {
        try { st = await S.oven({ do: 'state' }); } catch (e) { st = { error: e.message }; }
        if (!d.open || mine !== turn) return; draw();
        if (!st.pending) { if (st.linked) keepWait(null); return; }
        await new Promise(r => setTimeout(r, 6000)); if (!d.open || mine !== turn) return;
        if (Date.now() > end) { st = { error: 'Home Connect has not confirmed it yet. Connect again.' }; draw(); return; }
      }
    };
    async function connect() {
      turn = {};
      say('Starting…'); let x; try { x = await S.oven({ do: 'connect' }); } catch (e) { st = { error: e.message }; draw(); return; }
      x.end = Date.now() + x.seconds * 1000; keepWait(x); return follow(x);
    }
    // Home Connect sends you back to the main page of this app, so the code is kept and picked up again there.
    async function follow(x) {
      st = x; draw(); let wait = x.wait, first = x.back;
      while (d.open && !stopPoll && Date.now() < x.end) {
        if (!first) await new Promise(r => setTimeout(r, wait * 1000)); first = false; if (!d.open) return;
        try { const p = await S.oven({ do: 'poll', device: x.device }); if (p.linked) { keepWait(null); toast('The oven is connected'); return load(); } if (p.slower) wait += 5; }
        catch (e) { if (e.net) continue; // the phone was asleep or offline for a moment
          keepWait(null); let now = null; try { now = await S.oven({ do: 'state' }); } catch (e2) { /* show the first message */ } st = now && now.linked ? now : { error: e.message }; if (d.open) draw(); return; }
      }
      if (d.open) { keepWait(null); st = { error: 'The code has expired. Connect again.' }; draw(); }
    }
    d.addEventListener('click', async e => {
      if (e.target === d) return d.close(); const b = e.target.closest('button'); if (!b || b.disabled) return; const a = b.dataset.a;
      if (a === 'close') return d.close();
      if (b.dataset.heat) { read(); const was = v.heat; v.heat = b.dataset.heat; if (set && was !== v.heat && v.temp === (was === 'hot' ? fan : base)) v.temp = v.heat === 'hot' ? fan : base; draw(); return; }
      if (a === 'retry') return load(); if (a === 'connect') return connect();
      read();
      if (a !== 'stop' && !(v.temp >= 30 && v.temp <= 275 && v.minutes >= 0 && v.minutes <= 720)) { say('Choose a temperature from 30 to 275 °C and a time up to 12 hours.', true); return; }
      if (a === 'start' && !(await ask('Start the oven?', `It heats to ${v.temp} °C${v.minutes ? ' and stops after ' + time(v.minutes) : ' and stays on until you stop it'}. Make sure nothing is in it that should not get hot.`, 'Start', 'Not now'))) return;
      b.disabled = true; say('Sending…');
      try { const x = await S.oven(a === 'stop' ? { do: 'stop' } : { do: 'send', heat: v.heat, temp: v.temp, minutes: v.minutes || null, start: a === 'start' });
        if (a === 'send') { say(x.timed || !v.minutes ? 'On the display of the oven. Press start there.' : 'On the display of the oven, without the time. Set the time there, then press start.'); b.disabled = false; }
        else { toast(a === 'stop' ? 'The oven has stopped' : 'The oven is on'); setTimeout(() => { if (d.open) load(); }, 1500); }
      } catch (e2) { say(e2.message, true); b.disabled = false; }
    });
    d.addEventListener('close', () => { stopPoll = true; d.remove(); }); document.body.append(d); d.showModal(); const w = set ? null : waiting(); if (w) follow({ ...w, back: true }); else load();
  }
  const keepWait = x => kept('ovenwait', x ? JSON.stringify({ device: x.device, code: x.code, url: x.url, wait: x.wait, end: x.end }) : 'no');
  const waiting = () => { try { const x = JSON.parse(kept('ovenwait')); return x && x.device && x.end > Date.now() + 3000 ? x : null; } catch (e) { return null; } };
  // Called when the app opens or comes back into view: finish connecting without starting over.
  const resumeOven = () => { if (S.demo || $('dialog')) return; const back = fromHC; fromHC = false; if (back || waiting()) ovenSheet(null); };
  let fromHC = /(^|\.)(home-connect\.com|singlekey-id\.com)$/.test((() => { try { return new URL(document.referrer).hostname; } catch (e) { return ''; } })());
  const ovenBtn = (x, cls) => x ? `<button class="btn ${cls || 'second'}" data-do="oven" data-t="${x.temp}" data-fan="${x.fan || ''}" data-m="${x.minutes || ''}">${icon('oven')}Oven: ${x.temp} °C${x.minutes ? ', ' + time(x.minutes) : ''}</button>` : '';

  // ---------- share and print ----------
  function asText(r) {
    const k = factor(r), out = [r.title, [r.servings ? c.portions(r) : '', r.minutes ? time(r.minutes) : ''].filter(Boolean).join(', '), ''];
    if (r.ingredients.length) { out.push('INGREDIENTS'); for (const i of r.ingredients) out.push('head' in i ? '\n' + i.head : '- ' + [c.amt(i, k), i.en || i.nl].filter(Boolean).join(' ') + (i.note ? ', ' + i.note : '')); out.push(''); }
    if (r.steps.length) { out.push('METHOD'); r.steps.forEach((s, i) => out.push(i + 1 + '. ' + c.words(s.text))); out.push(''); }
    if (r.source_url && !window.RecipeWeb.unsafe(r.source_url)) out.push('Original: ' + r.source_url); if (r.video_url) out.push('Video: ' + r.video_url);
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  const cur = () => find(top().id);
  const acts = {
    week: () => { if (top().v !== 'week') go('week', { w: 0 }); if (db.meals) return lists().then(() => { if (top().v === 'week') again(); }); },
    weekgo: b => { top().w = (top().w || 0) + +b.dataset.d; again(); scrollTo(0, 0); },
    mealpick: b => { const d = b.dataset.day, has = mealsOn(d).map(m => m.slot); go('pick', { mode: 'meal', day: d, slot: has.includes('dinner') ? has.includes('lunch') ? 'breakfast' : 'lunch' : 'dinner' }); },
    pickmain: b => { const a = top(); a.main = a.main === b.dataset.k ? '' : b.dataset.k; $$('.mains button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === a.main)); $('#pl').innerHTML = picks(a.q, a.mode, a); },
    slot: b => { top().slot = b.dataset.k; again(); },
    mealadd: async b => { const a = top(), r = find(b.dataset.id); await plan(r, a.day, a.slot); await lists(); await back(); toast(r.title + ' is in the week'); },
    mealtext: () => { const a = top(); nameSheet('Something without a recipe', '', 'Put it in the week', async v => { await S.mealSave({ day: a.day, slot: a.slot, title: v }); await lists(); await back(); }); $('#bname').placeholder = 'Leftovers, eating out…'; },
    mealmenu: b => mealSheet(db.meals.find(m => m.id === b.dataset.id)),
    plansheet: b => planSheet(b.dataset.id ? find(b.dataset.id) : cur()),
    weekfill: async () => {
      const start = K.plus(K.monday(new Date()), (top().w || 0) * 7), t = today(), used = new Set((db.meals || []).filter(m => m.day >= K.iso(K.plus(start, -7))).map(m => m.recipe_id)), xs = ideas('dinner', Date.now() % 1e9).filter(r => !used.has(r.id)); let k = 0;
      const kinds = []; await save(async () => { for (let i = 0; i < 7; i++) { const d = K.iso(K.plus(start, i)); if (d < t || mealsOn(d).some(m => m.slot === 'dinner')) continue;
        const pick_ = xs.find(r => !kinds.slice(-2).includes(kind(r))) || xs[0]; if (!pick_) break; xs.splice(xs.indexOf(pick_), 1); kinds.push(kind(pick_)); await plan(pick_, d, 'dinner'); k++; } }); toast(k ? n(k, 'dinner') + ' suggested. Tap the dots to change one.' : 'No recipes left to suggest.');
    },
    reach: b => { kept('reach', b.dataset.k); again(); },

    books: () => go('books'), book: b => go('book', { id: b.dataset.id }), booksheet: () => bookSheet(cur()),
    booknew: b => { ready(); const kind_ = b.dataset.k; nameSheet(kind_ === 'menu' ? 'New guest menu' : 'New cookbook', '', 'Make it', async v => { const id = await S.bookSave({ name: v, kind: kind_, ...(kind_ === 'menu' ? { guests: 4 } : {}) }); await lists(); go('book', { id }); }); },
    bookpick: () => go('pick', { mode: 'book', id: top().id }),
    bookadd: async b => { const a = top(), id = b.dataset.id, on = db.inBook.some(x => x.book_id === a.id && x.recipe_id === id); await S.bookPut(a.id, [id], !on); await lists(); b.setAttribute('aria-pressed', !on); b.lastElementChild.outerHTML = icon(on ? 'plus' : 'check'); },
    bookout: b => { const a = top(); return save(() => S.bookPut(a.id, [b.dataset.id], false)); },
    bookmenu: () => { const x = db.books.find(y => y.id === top().id); sheet(`<h2>${esc(x.name)}</h2><button class="btn second" data-a="name">Rename</button><button class="btn plain" data-a="drop">Delete</button><button class="btn second" data-a="">Cancel</button>`, async (b, d) => { d.close(); const a = b.dataset.a;
      if (a === 'name') nameSheet('Rename', x.name, 'Save', v => save(() => S.bookSave({ id: x.id, name: v }), 'Saved'));
      if (a === 'drop' && await ask('Delete ' + x.name + '?', 'The recipes themselves stay.', 'Delete', 'Keep it')) try { await S.bookDrop(x.id); await lists(); await back(); toast('Deleted'); } catch (e) { fail(e); } }); },
    guests: b => { const x = db.books.find(y => y.id === top().id); return save(() => S.bookSave({ id: x.id, guests: Math.min(99, Math.max(1, (x.guests || 4) + +b.dataset.d)) })); },
    menubuy: async () => { const x = db.books.find(y => y.id === top().id), rs = db.inBook.filter(y => y.book_id === x.id).map(y => find(y.recipe_id)).filter(r => r && r.ingredients.length); if (!db.plan) throw new Error(NEED_SQL); for (const r of rs) await S.planSave(r.id, r.servings ? x.guests || 4 : 1); await lists(); go('groceries'); toast(n(rs.length, 'dish', 'dishes') + ' on the grocery list'); },

    oven: b => ovenSheet(b.dataset.t ? { temp: +b.dataset.t, fan: +b.dataset.fan || 0, minutes: +b.dataset.m || 0 } : null),
    todo: () => go('todo', { tab: 'r' }), todotab: b => { const t = top(); t.tab = b.dataset.k; t.k = ''; t.more = 0; again(); scrollTo(0, 0); }, todof: b => { const t = top(); t.k = b.dataset.k; t.more = 0; again(); }, todowho: b => { top().who = b.dataset.k; top().more = 0; again(); }, todomore: () => { const t = top(); t.more = (t.more || 40) + 40; again(); },
    fix: b => c.openDraft(JSON.parse(JSON.stringify(find(b.dataset.id)))),
    diary: () => go('diary'), made: () => diarySheet(cur()), diaryedit: b => { const x = db.diary.find(y => y.id === b.dataset.id); diarySheet(find(x.recipe_id), x); },
    votes: () => go('votes'), want1: async b => { ready(); const r = b.dataset.id ? find(b.dataset.id) : cur(), on = !wants(r.id).includes(S.me); await save(() => S.vote(r.id, on)); toast(on ? both(r.id) ? 'You both want this' : 'Your vote is in' : 'Vote taken back'); },
    useup: () => go('useup'), use: b => { const k = b.dataset.k; ui.use[ui.use.has(k) ? 'delete' : 'add'](k); again(); },
    freezerlist: () => { ui.shelf = 'home'; ui.state = 'frozen'; go('pantry'); },
    scale: () => scaleSheet(cur()), unscale: () => { delete ui.k[top().id]; again(); },
    metric: () => { ui.metric = !ui.metric; kept('metric', ui.metric ? 'yes' : 'no'); again(); },
    sendto: async () => { const r = cur(), text = asText(r); if (navigator.share) { try { await navigator.share({ title: r.title, text }); return; } catch (e) { if (e.name === 'AbortError') return; } } await navigator.clipboard.writeText(text); toast('Copied. Paste it in WhatsApp or an email.'); },
    print: () => { window.print(); },
    copyadd: async () => { await navigator.clipboard.writeText(addUrl()); toast('Copied'); }
  };
  const kind = r => { const u = [...(usage().of.get(r.id) || new Map()).keys()].join(' '); return (u.match(/chicken|beef|pork|lamb|salmon|shrimp|fish|tofu|lentils|pasta|turkey/) || [r.cuisine || r.category])[0]; };
  const addUrl = () => location.origin + location.pathname + '?add=';
  const forms = {
    freezer: async f => { ready(); const v = f.elements.line.value.trim(); if (!v) return; const m = P.exact(v) || P.find(v), en = v[0].toUpperCase() + v.slice(1), old = (db.stock || []).find(s => s.en.toLowerCase() === v.toLowerCase());
      await S.stockSave(old ? { id: old.id, frozen: true, status: 'in' } : { en, nl: m && m.en.toLowerCase() === v.toLowerCase() ? m.nl : T.toDutch(v) || '', grp: m && P.GROUPS.includes(m.group) ? m.group : 'Other', status: 'in', counts: m ? m.en.toLowerCase() : v.toLowerCase(), frozen: true }); await lists(); again(); $('[data-form=freezer] input').focus(); toast(en + ' is in the freezer'); },
    useup: async f => { const v = f.elements.line.value.trim(); if (!v) return; const m = P.exact(v) || P.find(v); ui.use.add(m ? m.en.toLowerCase() : v.toLowerCase()); again(); }
  };
  root.addEventListener('input', e => { if (e.target.id === 'pq') { const a = top(); a.q = e.target.value; $('#pl').innerHTML = picks(a.q, a.mode, a); } });
  root.addEventListener('change', e => { if (e.target.id === 'serveat') { const id = top().id, v = e.target.value; save(() => S.bookSave({ id, serve_at: v ? new Date(v).toISOString() : null })).catch(fail); } });

  // ---------- parts for the recipe page, the home page and the grocery list ----------
  const did = r => { const b = (k, i, l, p) => `<button data-do="${k}" ${p === undefined ? '' : `aria-pressed="${p}"`}>${icon(i)}<span>${l}</span></button>`, m = nextMeal(r.id), mine = wants(r.id).includes(S.me), book = (db.inBook || []).some(x => x.recipe_id === r.id);
    return `<div class="did">${b('plansheet', 'cal', m ? near(m.day) : 'Plan', !!m)}${b('booksheet', 'books', 'Cookbook', book)}${b('want1', 'heart', both(r.id) ? 'Both want' : mine ? 'You want this' : 'I want this', mine)}${b('sendto', 'share', 'Share')}${b('print', 'print', 'Print')}</div>`; };
  const made = r => { const xs = (db.diary || []).filter(x => x.recipe_id === r.id).sort((a, b) => a.made_on < b.made_on ? 1 : -1); return `<section class="made"><div class="row"><h2>Cooking diary</h2></div>${xs.length ? `<ul>${xs.slice(0, 5).map(x => `<li><button data-do="diaryedit" data-id="${esc(x.id)}"><b>${day(x.made_on, { day: 'numeric', month: 'long', year: 'numeric' })}</b>${x.note ? `<span>${esc(x.note)}</span>` : ''}</button></li>`).join('')}</ul>` : '<p class="muted">Not made yet.</p>'}<button class="btn second" data-do="made">We made this</button></section>`; };
  const shortcuts = () => `<nav class="ways" aria-label="More">${[['votes', 'heart', 'What shall we eat?'], ['useup', 'leaf', 'Use it up'], ['books', 'books', 'Cookbooks'], ['diary', 'note', 'Diary'], ['todo', 'list', 'To finish']].map(([k, i, l]) => `<button data-do="${k}">${icon(i)}${l}${k === 'votes' && matches().length ? `<i>${matches().length}</i>` : k === 'todo' && unfinished().length ? `<small>${unfinished().length}</small>` : ''}</button>`).join('')}</nav>`;
  const shop = () => { if (!db.meals) return ''; const xs = upcoming(); return `<section><div class="row"><h2>From the week</h2><button class="link" data-do="week">Open the week</button></div><div class="seg" role="group" aria-label="How far ahead">${[7, 14].map(k => `<button data-do="reach" data-k="${k}" aria-pressed="${reach() === k}">Next ${k} days</button>`).join('')}</div>${xs.length ? `<p class="muted">${xs.map(m => { const r = find(m.recipe_id); return r ? esc(r.title) : ''; }).filter(Boolean).join(', ')}.</p>` : '<p class="muted">No meals planned.</p>'}</section>`; };
  return { resumeOven, gapBox, ovenBtn, views, acts, forms, upcoming, recent, frozen, frozenIn, did, made, shortcuts, shop, addUrl, nextMeal, stuff };
};
