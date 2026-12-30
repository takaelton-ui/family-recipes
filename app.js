(function () {
  'use strict';
  const T = window.RecipeText, S = window.Store, ON = window.OneNote, Web = window.RecipeWeb, P = window.Pantry;
  const CATS = ['Breakfast', 'Main', 'Side', 'Soup', 'Salad', 'Sauce', 'Bread', 'Snack', 'Dessert', 'Drink', 'Ideas'];
  const noFilter = () => ({ cat: '', cuisine: '', tag: '', max: 0, min: 0, extra: '', miss: '', main: [], has: [], not: [] });
  const root = document.getElementById('app'), toastBox = document.getElementById('toast');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (q, el) => (el || document).querySelector(q), $$ = (q, el) => [...(el || document).querySelectorAll(q)];

  const db = { members: [], recipes: [], ratings: [], names: [], stock: [], plan: [], groceries: [], ah: [], usuals: [], photos: {}, meals: null, books: null, inBook: null, diary: null, votes: null, foods: null, shops: null, buyAt: null };
  const kept = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { /* private browsing */ } return v || ''; };
  const LOOKS = { grid: 'Tiles', big: 'Large photos', rows: 'Compact list' }, SORTS = { name: 'name', cat: 'category', rating: 'rating', time: 'quickest', few: 'fewest ingredients', new: 'newest', home: 'what we have', luck: 'surprise me' };
  const K = window.Kitchen; let F = null, X = null, B = null; // F: the family screens, X: video per step, nutrition, posts and special shops. Set at the end
  const ui = { k: {}, use: new Set(), metric: kept('metric') !== 'no', look: LOOKS[kept('look')] ? kept('look') : 'grid', luck: 1, owner: 'all', q: '', f: noFilter(), shelf: 'home', state: '', did: new Set(), qty: {}, sent: '', usual: false, iq: '', sort: SORTS[kept('sort')] ? kept('sort') : 'name', serves: {}, ticks: {}, step: 0, sections: null, section: '', pages: null, picked: new Set(), queue: [], at: 0 };
  let stack = [{ v: 'home' }], draft = null, dirty = false, seq = 0;

  // ---------- helpers ----------
  const member = id => db.members.find(m => m.user_id === id);
  const ownerName = r => r.owner_id ? (member(r.owner_id) || {}).name || 'Unknown' : 'Both';
  const ownerColor = r => r.owner_id ? (member(r.owner_id) || {}).color || '#4A5B75' : '#1D6B45';
  const score = id => { const x = db.ratings.filter(r => r.recipe_id === id); return x.length ? x.reduce((a, r) => a + r.stars, 0) / x.length : 0; };
  const time = m => !m ? '' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 : '');
  const safeUrl = u => /^https?:\/\//i.test(u || '') && !Web.unsafe(u) ? u : '';
  const STAR = 'M10 1l2.7 5.800 6.300.8-4.600 4.300 1.200 6.200L10 15l-5.600 3.100 1.200-6.200L1 7.600l6.300-.8z';
  const star = on => `<svg aria-hidden="true" class="${on ? 'f' : ''}" viewBox="-1 -1 22 22"><path d="${STAR}"/></svg>`;
  const tiny = `<svg class="st" aria-hidden="true" width="16" height="16" viewBox="0 0 20 20"><path d="${STAR}"/></svg>`;
  const icon = k => window.Icons.ui(k);
  // One letter, or two when both names start the same, such as El and Ed.
  const initials = m => { const a = [...m.name], same = db.members.some(o => o !== m && [...o.name][0].toUpperCase() === a[0].toUpperCase()); return a[0].toUpperCase() + (same && a[1] ? a[1].toLowerCase() : ''); };
  const face = m => `<span class="av" style="--c:${esc(m.color)}" aria-hidden="true">${esc(initials(m))}</span>`;
  const faces = r => `<span class="avs">${(r.owner_id ? db.members.filter(m => m.user_id === r.owner_id) : db.members).map(face).join('')}</span>`;
  let toastTimer;
  function toast(msg, bad) { toastBox.textContent = msg; toastBox.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastBox.className = ''; }, bad ? 7000 : 3200); }
  function fail(e) { console.error(e); toast(navigator.onLine === false ? 'You are offline. Try again when you have a connection.' : (e && e.message) || 'Something went wrong. Try again.', true); }
  async function busy(btn, fn) { if (btn) { if (btn.disabled) return; btn.disabled = true; } try { return await fn(); } catch (e) { fail(e); } finally { if (btn) btn.disabled = false; } }
  function ask(title, text, yes, no, calm) {
    return new Promise(done => {
      const d = document.createElement('dialog');
      d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><button class="btn${calm ? '' : ' danger'}" value="1">${esc(yes)}</button><button class="btn second" value="">${esc(no)}</button>`;
      d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) d.close(b.value); });
      d.addEventListener('close', () => { d.remove(); done(!!d.returnValue); });
      document.body.append(d); d.showModal(); $('.second', d).focus();
    });
  }

  // A photo of an ingredient: your own when you took one, otherwise from the open photo sites.
  const Foods = window.Foods, ownPhoto = k => { const x = (db.foods || []).find(f => f.key === k); return x && db.photos[x.photo_path]; };
  // k: the ingredient. mine: a product of ours, such as one brand of spice mix, which can have a photo of its own pack.
  const seen = (k, mine) => (mine && ownPhoto(mine)) || ownPhoto(k) || (Foods.photo(k) || {}).src;
  const foodPic = (k, big, mine) => { const own = (mine && ownPhoto(mine)) || ownPhoto(k), p = Foods.photo(k, big); return `<span class="fp${big ? ' big' : ''}${!own && p && p.cut ? ' cut' : ''}">${own || p ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${esc(own || p.src)}">` : ''}</span>`; };
  const snap = (k, name, big, inner) => `<label class="${inner ? 'link file' : 'fp add' + (big ? ' big' : '')}">${icon('photo')}${inner || '<span class="hid">Add a photo of ' + esc(name) + '</span>'}<input type="file" accept="image/*" data-food="${esc(k)}"></label>`;
  // In lists: the photo, or a camera button where there is none yet.
  const picOrAdd = (k, name, mine, big) => seen(k, mine) ? foodPic(k, big, mine) : snap(mine || k, name, big);
  // The photo in the form for something new: kept here until the form is saved.
  const newPic = () => { const p = ui.newpic; return `${p ? `<img alt="Photo of the new ingredient" src="${p.url}">` : ''}<label class="btn second file">${icon('photo')}${p ? 'Take another photo' : 'Take a photo'}<input type="file" id="newpic" accept="image/*"></label><p class="muted" role="status">${p ? p.say : 'Of the front of the pack. The app then fills in the name.'}</p>`; };
  const newBox = () => db.foods ? `<div class="newpic" id="newbox">${newPic()}</div>` : '';
  function clearPic() { if (ui.newpic) URL.revokeObjectURL(ui.newpic.url); ui.newpic = null; }
  async function takeNew(input) {
    const file = input.files[0]; if (!file) return; clearPic(); const p = ui.newpic = { file, url: URL.createObjectURL(file), say: 'Reading the name…' }, show = () => { const b = $('#newbox'); if (b && ui.newpic === p) b.innerHTML = newPic(); }; dirty = true; show();
    try {
      const i = (await lookAt(file))[0], f = $('form[data-form=stock],form[data-form=item]'); if (ui.newpic !== p) return;
      if (!i || !(i.en || i.nl)) p.say = 'The name could not be read. Please type it.';
      else { const m = P.exact(i.en || '') || P.exact(i.nl || ''), put = (k, v) => { const e = f && f.elements[k]; if (e && !e.value.trim() && v) e.value = v; }; put('en', m ? m.en : i.en || i.nl); put('nl', m ? m.nl : i.nl); if (f && m && f.elements.grp.value === 'Other') f.elements.grp.value = m.group; p.say = 'Please check the name before you save.'; }
    } catch (e) { console.warn(e); p.say = 'The name could not be read now. Please type it; the photo is kept.'; }
    show();
  }
  // Saves the photo that goes with something new. The ingredient itself is already safe when this fails.
  async function saveNew(k) { const p = ui.newpic; if (!p) return true; let path; try { path = await S.addPhoto(p.file); await S.foodPhoto(k, path); clearPic(); return true; } catch (e) { console.warn(e); if (path) drop([path]); return false; } }
  // Photos only: every photo is one product. The name is read, and it is saved with its photo, without a form.
  const newq = ui.newq = []; let lane = Promise.resolve();
  const lookAt = async (...fs) => { const files = []; for (const f of fs.filter(Boolean)) files.push({ type: 'image/jpeg', data: await b64(await S.shrink(f, 1200)) }); return (await S.ai({ look: true, files })).items || []; };
  // The date on a pack and what is in it. Both need two columns in the database.
  const SIDES = ['back', 'side'], dated = () => !!(db.stock || []).length && 'pack' in db.stock[0];
  const dayText = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), daysTo = d => Math.round((new Date(d + 'T12:00') - new Date(K.iso(new Date()) + 'T12:00')) / 864e5);
  const goodDay = d => /^20[2-4]\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d || '') && !isNaN(new Date(d + 'T12:00')) && K.iso(new Date(d + 'T12:00')) === d ? d : '';
  const soon = s => !!s.best_before && s.status !== 'out' && !s.frozen && daysTo(s.best_before) <= 14;
  const dateLine = s => !s.best_before ? '' : daysTo(s.best_before) < 0 ? 'date passed on ' + dayText(s.best_before) : 'keeps until ' + dayText(s.best_before);
  async function saveFacts(k, xs) { // what the photos tell: the earliest date that has not passed counts, because that pack goes first
    const s = db.stock.find(x => stockKey(x) === k), x = {}; if (!s || !dated()) return '';
    const day = xs.map(i => goodDay(i.date)).filter(Boolean).sort()[0], pack = xs.map(i => String(i.pack || '').trim().slice(0, 60)).find(Boolean), brand = xs.map(i => String(i.brand || '').trim().slice(0, 120)).find(Boolean);
    if (day && (!s.best_before || s.status === 'out' || daysTo(s.best_before) < 0 || day < s.best_before)) x.best_before = day;
    if (pack && !s.pack) x.pack = pack; if (brand && !s.brand) x.brand = brand;
    if (Object.keys(x).length) try { await S.stockSave({ id: s.id, ...x }); Object.assign(s, x); } catch (e) { console.warn(e); return ''; } // the photo itself is safe
    return [day && 'date ' + dayText(day), pack].filter(Boolean).join(', ');
  }
  // One ingredient, several packs. The rules are in packs.js.
  const Q = window.Packs, many = () => !!(db.stock || []).length && 'packs' in db.stock[0], atK = k => db.stock.find(x => stockKey(x) === k);
  const packsOf = s => Q.list(s, stockKey(s), db.foods || []), photoAt = (k, n, side) => (db.foods || []).find(x => x.key === Q.key(k, n, side));
  const factsOf = xs => { const one = (f, n) => xs.map(i => String((i && i[f]) || '').trim().slice(0, n)).find(Boolean) || ''; return { brand: one('brand', 80), size: one('pack', 60), date: xs.map(i => goodDay(i && i.date)).filter(Boolean).sort()[0] || '' }; };
  const fill = (p, f) => { p.brand = p.brand || f.brand; if (!p.size || (f.size.length > p.size.length && Q.oneThing(p, f))) p.size = f.size || p.size; if (f.date && (!p.date || f.date < p.date)) p.date = f.date; };
  // The monthly stock check: how many of everything. What was already checked is remembered on this phone.
  const checkAt = () => { try { const x = JSON.parse(kept('stockcheck') || '{}'); return x && Array.isArray(x.ids) && x.from && daysTo(x.from) > -14 ? x : { from: '', ids: [] }; } catch (e) { return { from: '', ids: [] }; } };
  const checkedOn = () => goodDay(kept('stockchecked')), checkDue = () => !checkedOn() || daysTo(checkedOn()) <= -28;
  const tick = ids => { const x = checkAt(), all = [...new Set([...x.ids, ...ids])]; kept('stockcheck', JSON.stringify({ from: x.from || K.iso(new Date()), ids: all })); };
  const grpOf = s => P.GROUPS.includes(s.grp) ? s.grp : 'Other';
  const checkBox = () => !many() ? '' : `<div class="stockcheck${checkDue() ? ' due' : ''}"><div><b>${checkDue() ? 'Time for the stock check' : 'Stock check'}</b><small>${checkAt().ids.length ? 'You are halfway. Carry on where you stopped.' : checkedOn() ? 'Last done on ' + dayText(checkedOn()) : 'Go past everything once a month and set how many there are.'}</small></div><button class="btn${checkDue() ? '' : ' second'}" data-do="stockcheck">${checkAt().ids.length ? 'Carry on' : 'Start'}</button></div>`;
  function checkRow(s) {
    const done = checkAt().ids.includes(s.id), xs = packsOf(s), many_ = xs.filter(p => !p.out).length > 1, line = (p, label) => { const c = p ? Q.amount(p) : null, out = s.status === 'out'; return `<div class="cnt"><span>${label}</span><span class="step"><button data-do="cntless" data-n="${p ? p.n : 1}" aria-label="One less"${out || c === 0 ? ' disabled' : ''}>${icon('minus')}</button><b>${out ? 0 : c == null ? '?' : c}</b><button data-do="cntmore" data-n="${p ? p.n : 1}" aria-label="One more">${icon('plus')}</button></span></div>`; };
    const live = xs.filter(p => !p.out), only = live[0] || xs[0], info = p => p ? [p.brand, p.size, dateLine({ best_before: p.out ? '' : p.date })].filter(Boolean).map(esc).join(', ') : '';
    return `<li data-id="${esc(s.id)}"${done ? ' class="done"' : ''}>${picOrAdd(itemKey(s.counts) || stockKey(s), s.en, stockKey(s))}<div><b>${esc(s.en)}</b>${s.frozen ? '<small>in the freezer</small>' : ''}${many_ ? live.map(p => line(p, esc(Q.title(p)) + (p.date ? `<small>${esc(dateLine({ best_before: p.date }))}</small>` : ''))).join('') : line(only, `<small>${[STATUS[s.status], info(only)].filter(Boolean).join(', ')}</small>`)}<div class="acts"><button class="link" data-do="cntok" aria-pressed="${done}">${done ? icon('check') + 'Checked' : 'This is right'}</button>${s.status === 'out' ? '' : `<button class="link" data-do="cntlow">${s.status === 'low' ? 'Not low' : 'Running low'}</button>`}</div></div></li>`;
  }
  const checkHead = () => { const n = db.stock.length, d = db.stock.filter(s => checkAt().ids.includes(s.id)).length; return `<b role="status">${d} of ${n} checked</b><progress max="${n || 1}" value="${d}">${d}</progress>`; };
  function checkShow(s) { const li = $(`#check li[data-id="${CSS.escape(s.id)}"]`); if (li) li.outerHTML = checkRow(s); const h = $('#checkhead'); if (h) h.innerHTML = checkHead(); }
  const slow = new Map(); // several taps on plus or minus are saved together
  function countTo(s, n, d) {
    const xs = packsOf(s); let p = xs.find(y => y.n === n); if (!p) { p = { n: Q.next(xs), brand: '', size: '', date: '', out: s.status === 'out' }; xs.push(p); if (d > 0 && s.status !== 'out') d = 0; } if (s.status === 'out') xs.forEach(y => { y.out = true; });
    Q.setCount(p, Q.amount(p) + d); const none = xs.every(y => y.out), x = { ...Q.sum(xs), status: none ? 'out' : s.status === 'out' ? 'in' : s.status }, was = slow.get(s.id);
    if (was) clearTimeout(was.t); const old = was ? was.old : { packs: s.packs, brand: s.brand, pack: s.pack, best_before: s.best_before, status: s.status }; Object.assign(s, x); tick([s.id]); checkShow(s);
    const save = async () => { slow.delete(s.id); try { await S.stockSave({ id: s.id, packs: s.packs, brand: s.brand, pack: s.pack, best_before: s.best_before, status: s.status }); } catch (e) { Object.assign(s, old); const c = checkAt(); kept('stockcheck', JSON.stringify({ ...c, ids: c.ids.filter(i => i !== s.id) })); checkShow(s); fail(e); } };
    slow.set(s.id, { old, save, t: setTimeout(save, 600) });
  }
  const saveSlow = () => Promise.all([...slow.values()].map(x => { clearTimeout(x.t); return x.save(); }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveSlow(); });
  const packLine = p => [p.brand, p.size, p.date && 'date ' + dayText(p.date)].filter(Boolean).join(', ');
  async function putPacks(s, xs, more) { const x = { ...Q.sum(xs), ...more }; await S.stockSave({ id: s.id, ...x }); Object.assign(s, x); }
  async function movePhoto(from, to) { const o = db.foods.find(x => x.key === from); if (!o) return; await S.foodPhoto(to, o.photo_path); await S.foodPhoto(from, null); db.foods = [...db.foods.filter(x => x.key !== from && x.key !== to), { key: to, photo_path: o.photo_path }]; }
  // Finds the pack a new photo belongs to, or makes a new one. Everything that was used up before stays used up.
  function placePack(s, f, wasOut) {
    const k = stockKey(s), xs = packsOf(s); if (wasOut) xs.forEach(p => { p.out = true; });
    let p = Q.known(xs, f), old = !!p; if (!p) p = xs.find(y => !y.brand && !y.size && !photoAt(k, y.n));
    if (!p) { if (xs.length >= Q.MOST) throw new Error('This ingredient already has ' + Q.MOST + ' packs. Remove one first.'); p = { n: Q.next(xs), brand: '', size: '', date: '', out: false }; xs.push(p); }
    if (p.out) { p.out = false; p.date = ''; } fill(p, f); return { xs, p, old };
  }
  const extras = e => SIDES.filter(n => e.more[n]);
  const backBox = (e, i) => SIDES.filter(n => !e.more[n]).map(n => `<label class="link file">${icon('photo')}Photo of the ${n}<input type="file" data-back="${i}" data-side="${n}" accept="image/*" capture="environment"></label>`).join('');
  const newRow = (e, i) => `<li><span class="two-pics"><img alt="Front" src="${e.url}">${extras(e).map(n => `<img alt="${n === 'back' ? 'Back' : 'Side'}" src="${e.more[n].url}">`).join('')}</span><div><b>${esc(e.en || (e.state === 'wait' ? 'Reading the name…' : 'Not added yet'))}</b>${e.state === 'done' ? `<span class="saved">${icon('check')}Saved</span>` : ''}<small>${esc(e.say || '')}</small>${e.facts ? `<small>On the pack: ${esc(e.facts)}</small>` : ''}${e.bsay ? `<small>${esc(e.bsay)}</small>` : ''}${backBox(e, i)}${e.state === 'done' ? `<div><button class="link" data-do="newfix" data-i="${i}">Open</button> ${extras(e).length && many() ? `<button class="link" data-do="newapart" data-i="${i}">Not the same pack</button>` : ''}${e.made ? `<button class="link" data-do="newundo" data-i="${i}">Remove</button>` : ''}</div>` : e.state === 'fail' ? `<div><button class="link" data-do="newagain" data-i="${i}">Try again</button><button class="link" data-do="newtype" data-i="${i}">Type the name</button></div>` : ''}</div></li>`;
  const newDone = () => { const n = newq.filter(e => e.state === 'done').length, w = newq.filter(e => e.state === 'wait').length; return n || w ? `<p role="status"><b>${w ? 'Reading ' + w + (w === 1 ? ' photo…' : ' photos…') : n + (n === 1 ? ' product saved' : ' products saved')}</b>${w ? '' : '. Take the next photo, or tap Done.'}</p>${n && !w ? '<button class="btn" data-do="newdone">Done</button>' : ''}` : ''; };
  const newList = () => newq.map((e, i) => [e, i]).filter(x => x[0].state !== 'gone').reverse().map(x => newRow(...x)).join('');
  const drawNew = () => { const b = $('#newlist'); if (b) { b.innerHTML = newList(); $('#newdone').innerHTML = newDone(); } };
  async function addOne(e) {
    e.state = 'wait'; e.say = ''; drawNew();
    try {
      if (!e.en) { let i = (await lookAt(e.file, ...extras(e).map(n => e.more[n].file)))[0]; if (e.only) i = { ...i, en: e.only, nl: '' }; e.read = i; if (!i || !(i.en || i.nl)) { e.state = 'fail'; e.say = 'The name could not be read. Add a photo of the back, or try again closer by.'; return drawNew(); } const m = P.exact(i.en || '') || P.exact(i.nl || ''), up = t => t.trim().slice(0, 1).toUpperCase() + t.trim().slice(1, 120); e.name = m ? m.en : up(i.en || i.nl); e.nl = m ? m.nl : (i.nl || '').trim().slice(0, 120); e.grp = m ? m.group : P.GROUPS.includes(i.grp) ? i.grp : 'Other'; }
      const has = db.stock.find(x => stockKey(x) === stockKey({ en: e.name })), k = stockKey({ en: e.name });
      const before = newq.slice(0, newq.indexOf(e)).filter(x => x.state !== 'gone').pop(); // two photos of the same thing after each other are its front and back
      const side = before && SIDES.find(n => !before.more[n]), was = has && has.status === 'out';
      if (side && before.state === 'done' && before.en === e.name && !extras(e).length && !e.apart && Q.oneThing(factsOf([before.read, ...extras(before).map(n => before.more[n].read)]), factsOf([e.read]))) { before.more[side] = { file: e.file, url: e.url, read: e.read }; e.state = 'gone'; return addBack(before, side); }
      if (!has) { await S.stockSave({ en: e.name, nl: e.nl, brand: '', grp: e.grp, status: 'in', note: '', counts: itemKey(e.name), swap: '' }); e.made = true; } else if (has.status !== 'in') await S.stockSave({ id: has.id, status: 'in' });
      if (many() || (e.made && !db.stock.length)) {
        e.en = e.name; await reload();
        if (many()) {
          const s = atK(k), f = factsOf([e.read]), { xs, p, old } = placePack(s, f, was), at = Q.key(k, p.n), kept = !!photoAt(k, p.n); e.n = p.n; e.key = at;
          if (!kept) { e.path = e.path || await S.addPhoto(e.file); await S.foodPhoto(at, e.path); } await putPacks(s, xs, { status: 'in' }); await reload();
          e.facts = packLine(p); e.state = 'done'; e.say = [e.nl, e.made ? 'New on your list at home' : old ? (kept ? 'You already had this pack. Your earlier photo is kept' : 'Photo added to this pack') : xs.length > 1 ? 'Added as pack ' + p.n + ' of ' + e.en : 'Photo added'].filter(Boolean).join('. '); return drawNew();
        }
      }
      e.en = e.name; if (!e.key) { e.key = k; for (let n = 2; n < 13 && db.foods.some(x => x.key === e.key); n++) e.key = k + ' #' + n; } // another pack of the same ingredient gets a photo of its own
      const old = e.key !== k; e.path = e.path || await S.addPhoto(e.file); await S.foodPhoto(e.key, e.path);
      await reload(); e.facts = await saveFacts(k, [e.read || {}]); e.state = 'done'; e.say = [e.nl, e.made ? 'New on your list at home' : 'Was already on your list. ' + (old ? 'Photo added to the ones you had' : 'Photo added')].filter(Boolean).join('. ');
    } catch (x) { console.warn(x); e.state = 'fail'; e.say = navigator.onLine === false ? 'No internet here. The photo is kept while the app stays open.' : e.en ? 'The name is saved, the photo not yet.' : x.message || 'That did not work.'; if (/already on the list/.test(e.say)) await reload().catch(() => {}); }
    drawNew();
  }
  async function addBack(e, n) {
    const m = e.more[n], word = 'Photo of the ' + n;
    try {
      e.bsay = 'Saving the ' + n + '…'; drawNew(); if (e.state !== 'done') { await addOne(e); m.read = m.read || {}; } if (e.state !== 'done') { e.bsay = ''; return drawNew(); }
      m.path = m.path || await S.addPhoto(m.file); await S.foodPhoto(e.key + ' #' + n, m.path); await reload(); e.bsay = word + ' saved'; drawNew();
      if (!m.read && dated()) { e.bsay = word + ' saved. Looking for a date…'; drawNew(); m.read = (await lookAt(m.file).catch(() => []))[0] || {}; }
      if (many()) { const s = atK(stockKey({ en: e.en })), xs = packsOf(s), p = xs.find(y => y.n === (e.n || 1)); if (p) { fill(p, factsOf([m.read])); await putPacks(s, xs); e.facts = packLine(p); } e.bsay = word + ' saved'; return drawNew(); }
      const f = await saveFacts(stockKey({ en: e.en }), [m.read || {}]); if (f) e.facts = [...new Set([...(e.facts || '').split(', '), ...f.split(', ')])].filter(Boolean).join(', '); e.bsay = word + ' saved';
    } catch (x) { console.warn(x); if (!m.path) { URL.revokeObjectURL(m.url); delete e.more[n]; } e.bsay = 'The photo of the ' + n + ' was not saved. Try it again.'; }
    drawNew();
  }
  function snapBack(e, n, f) { e.more[n] = { file: f, url: URL.createObjectURL(f) }; drawNew(); lane = lane.then(() => addBack(e, n)); }
  function snapNew(files, only) { for (const f of [...files].slice(0, 20)) { const e = { only, file: f, url: URL.createObjectURL(f), state: 'wait', more: {} }; newq.push(e); lane = lane.then(() => addOne(e)); } drawNew(); }
  // Suggestions while typing: after each letter, under the field.
  let picking = false;
  const known = kind => kind === 'used' ? [...usage().by.values()].map(u => u.item) : [...P.all(), ...(db.stock || []).filter(x => !P.exact(x.en))];
  function hint(x) {
    $$('.sug').forEach(b => b.remove()); const start = (x.name === 'line' && x.value.match(/^\s*[\d½¼¾⅓⅔.,/ ]+(?:(?:kg|g|gr|ml|cl|dl|l|x|pack|packs|pak|tins?|cans?|blik|bottles?|jars?|pot)\s+)?/i) || [''])[0], q = T.norm(x.value.slice(start.length)); if (!q) return;
    const rank = m => { const own = [m.en, m.nl].filter(Boolean).map(T.norm), ns = [...own, ...(m.names || []).map(T.norm)]; return own.some(n => n.startsWith(q)) ? 0 : own.some(n => n.includes(' ' + q)) ? 1 : q.length > 1 && ns.some(n => n.startsWith(q)) ? 2 : q.length > 2 && ns.some(n => n.includes(q)) ? 3 : 9; };
    const xs = known(x.dataset.sug).map(m => [rank(m), m]).filter(r => r[0] < 9).sort((a, b) => a[0] - b[0] || a[1].en.length - b[1].en.length || a[1].en.localeCompare(b[1].en)).slice(0, 7).map(r => r[1]); if (!xs.length) return;
    const b = document.createElement('div'); b.className = 'sug'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Suggestions'); b.innerHTML = xs.map(m => `<button type="button" data-v="${esc(m.en)}" data-nl="${esc(m.nl || '')}">${esc(m.en)}${m.nl && T.norm(m.nl) !== T.norm(m.en) ? `<small>${esc(m.nl)}</small>` : ''}</button>`).join('');
    b.field = x; b.start = start; (x.closest('.two') || x.closest('label')).after(b);
  }
  document.addEventListener('input', e => { if (!picking && e.target.dataset && e.target.dataset.sug) hint(e.target); });
  document.addEventListener('focusin', e => { const b = $('.sug'); if (b && e.target.matches('input,textarea,select') && e.target !== b.field) b.remove(); });
  document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.sug')) e.preventDefault(); }); // the field keeps the keyboard
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.sug button'); if (!b) return; e.stopPropagation(); e.preventDefault();
    const box = b.parentNode, x = box.field; x.value = box.start + b.dataset.v; box.remove();
    if (x.name === 'en' && x.form && x.form.elements.nl && !x.form.elements.nl.value) x.form.elements.nl.value = b.dataset.nl;
    picking = true; try { x.dispatchEvent(new Event('input', { bubbles: true })); } finally { picking = false; }
    if (x.name === 'line') x.form.requestSubmit();
  }, true);

  // A receipt: the food on it, ticked, and one button to add it all. The receipt itself is not saved.
  const b64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = () => no(new Error('This file could not be read.')); f.readAsDataURL(b); });
  const billRows = () => { const R = ui.bill, on = R.items.filter(x => x.on).length; return `<p>Everything ticked goes on your list at home, as in stock. Tap what is wrong or what you do not want.</p>${R.old ? '<p class="muted">Check these names well. Receipts are read better after the update in Supabase.</p>' : ''}<ul class="bill">${R.items.map((x, i) => `<li><label><input type="checkbox" data-bill="${i}"${x.on ? ' checked' : ''}><span><b>${esc(x.en)}</b><small>${esc([x.nl, x.line && 'on the receipt: ' + x.line, x.has ? 'already on your list' : 'new'].filter(Boolean).join(', '))}</small></span></label></li>`).join('')}</ul><div class="dock"><button class="btn" data-do="billadd"${on ? '' : ' disabled'}>${on ? 'Add ' + on + (on === 1 ? ' ingredient' : ' ingredients') : 'Nothing ticked'}</button></div>`; };
  async function readBill(fs) {
    if (fs.length > 8) throw new Error('Choose at most 8 files.');
    const at = top(), files = []; ui.bill = null; at.busy = true; again();
    try {
      for (const f of fs) { const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''); files.push({ type: pdf ? 'application/pdf' : 'image/jpeg', data: await b64(pdf ? f : await S.shrink(f, 2200)) }); }
      if (files.reduce((n, f) => n + f.data.length, 0) > 13e6) throw new Error('These files are too large together. Choose fewer files.');
      const d = await S.ai({ receipt: true, look: true, files }), seen = new Set(), items = [];
      for (const i of d.items || []) {
        const en = String(i.en || i.nl || '').trim(); if (!en) continue; const m = P.exact(i.en || '') || P.exact(i.nl || ''), x = { en: m ? m.en : (en[0].toUpperCase() + en.slice(1)).slice(0, 120), nl: (m ? m.nl : String(i.nl || '').trim()).slice(0, 120), grp: m ? m.group : P.GROUPS.includes(i.grp) ? i.grp : 'Other', line: String(i.line || '').slice(0, 80), on: true }, k = stockKey(x);
        if (seen.has(k)) continue; seen.add(k); x.has = db.stock.some(s => stockKey(s) === k); items.push(x);
      }
      if (!items.length) throw new Error(d.receipt ? 'No food was found on this receipt. Take the photo straight from above, in good light.' : 'No food could be read. Reading receipts needs the update in Supabase first.');
      ui.bill = { items, old: !d.receipt };
    } finally { at.busy = false; if (top() === at) again(); }
  }
  async function addBill() {
    const R = ui.bill, todo = R.items.filter(x => x.on && !x.ok); let n = 0;
    try {
      for (const x of todo) { const s = db.stock.find(y => stockKey(y) === stockKey(x)); if (!s) await S.stockSave({ en: x.en, nl: x.nl, brand: '', grp: x.grp, status: 'in', note: '', counts: itemKey(x.en), swap: '' }); else if (s.status !== 'in') await S.stockSave({ id: s.id, status: 'in' }); x.ok = true; n++; }
    } catch (e) { await lists().catch(() => {}); throw new Error(n ? n + ' added, then it stopped. Tap the button again for the rest.' : e.message); }
    ui.bill = null; await lists(); ui.shelf = 'home'; ui.iq = ''; stack.pop(); stack.pop(); if (top().v !== 'pantry') go('pantry'); else again(); toast(n + (n === 1 ? ' ingredient' : ' ingredients') + ' in stock');
  }
  async function joinPack(s, n, to) { // the front photo of pack n becomes the back or side of pack "to"
    const k = stockKey(s), xs = packsOf(s), p = xs.find(y => y.n === n), q = xs.find(y => y.n === to), side = Q.SIDES.find(d => !photoAt(k, to, d)); if (!p || !q || !side) return;
    await movePhoto(Q.key(k, n), Q.key(k, to, side)); fill(q, p); await putPacks(s, xs.filter(y => y !== p));
  }
  // The other packs of the same thing: loose, in paper, in plastic, one or many.
  const packs = k => (db.foods || []).filter(x => x.key.startsWith(k + ' #') && db.photos[x.photo_path]);
  const packName = (k, key) => { const t = key.slice(k.length), n = (t.match(/#(\d+)/) || [])[1], side = (t.match(/ #(back|side)$/) || [])[1]; return n ? 'Pack ' + n + (side ? ', ' + side : '') : side ? side[0].toUpperCase() + side.slice(1) : 'Pack'; };
  const packBox = k => { if (!db.foods) return ''; const xs = packs(k).sort((a, b) => a.key.localeCompare(b.key)), front = ownPhoto(k), open = SIDES.filter(n => !xs.some(x => x.key === k + ' #' + n)); return xs.length || front ? `<section><h2>More photos of the pack</h2>${xs.length ? `<ul class="packs">${xs.map(x => `<li><img alt="${esc(packName(k, x.key))}" loading="lazy" src="${esc(db.photos[x.photo_path])}"><span>${esc(packName(k, x.key))}</span><button class="link" data-do="foodnophoto" data-k="${esc(x.key)}">Remove</button></li>`).join('')}</ul>` : ''}${front ? open.map(n => snap(k + ' #' + n, k, false, 'Add a photo of the ' + n)).join('') : ''}${front && dated() ? `<button class="link" data-do="readpack" data-k="${esc(k)}">Read the date and pack size from the photos</button>` : ''}</section>` : ''; };
  const packList = s => {
    const k = stockKey(s), xs = packsOf(s), at = xs.filter(p => !p.out), gone = xs.filter(p => p.out), pic = p => { const f = photoAt(k, p.n), u = f && db.photos[f.photo_path]; return u ? `<img alt="" loading="lazy" src="${esc(u)}">` : `<i>${icon('box')}</i>`; };
    const row = p => `<li><button data-do="pack" data-n="${p.n}">${pic(p)}<span><b>${esc(Q.title(p))}${Q.amount(p) > 1 ? ' (' + Q.amount(p) + ')' : ''}</b><small${p.date && !p.out && daysTo(p.date) <= 14 ? ' class="why"' : ''}>${esc(p.out ? 'used up' : dateLine({ best_before: p.date }) || 'no date yet')}</small></span></button></li>`;
    return `<section class="packsof"><h2>Packs at home</h2>${at.length ? `<ul class="packlist">${at.map(row).join('')}</ul>` : '<p class="muted">Other brands and sizes of this ingredient come here, each with its own date.</p>'}<label class="btn second file">${icon('photo')}Add another brand or size<input type="file" data-packof="${esc(s.en)}" accept="image/*" capture="environment"></label><button class="link" data-do="packnew">Add without a photo</button>${xs.some(p => photoAt(k, p.n)) ? '<button class="link" data-do="packread">Read brand, size and date from the photos</button>' : ''}${gone.length ? `<details><summary>Used up (${gone.length})</summary><ul class="packlist">${gone.map(row).join('')}</ul></details>` : ''}</section>`;
  };
  const stockKey = s => s.en.trim().toLowerCase().slice(0, 120);
  async function takeFood(input) {
    const file = input.files[0], k = input.dataset.food; if (!file) return; if (!db.foods) throw new Error(NEED_SQL);
    toast('Saving the photo…'); const o = db.foods.find(y => y.key === k), p = await S.addPhoto(file);
    try { await S.foodPhoto(k, p); } catch (e) { drop([p]); throw e; }
    if (o) drop([o.photo_path]); Object.assign(db.photos, await S.photoUrls([p])); await lists(); $$('dialog[open]').forEach(d => d.close()); again(); toast('Photo saved');
  }
  document.addEventListener('error', e => { if (e.target.matches && e.target.matches('.fp img')) e.target.remove(); }, true);
  // Something at home that can stand in for a missing ingredient.
  const standIn = k => Foods.instead(k).map(x => ({ ...x, at: atHome().get(x.en.toLowerCase()) })).find(x => x.at && !x.at.swap);
  const picture = r => r.photo_path && db.photos[r.photo_path] ? `<img alt="" loading="lazy" src="${esc(db.photos[r.photo_path])}">` : window.Icons.dish(r).svg;

  // ---------- which recipes use which master ingredient ----------
  let uses = null;
  function usage() {
    if (!uses) { uses = { by: new Map(), of: new Map() };
      for (const r of db.recipes) { const set = new Map(); for (const i of r.ingredients) if (!i.head) for (const m of P.matches(i)) set.set(m.en.toLowerCase(), m);
        uses.of.set(r.id, set); for (const [k, m] of set) { if (!uses.by.has(k)) uses.by.set(k, { item: m, ids: [] }); uses.by.get(k).ids.push(r.id); } } }
    return uses;
  }
  // What each recipe is mainly about: chicken, fish, potatoes…
  let about = null;
  const mainsOf = r => { if (!uses || !about) { usage(); about = new Map(); } if (!about.has(r.id)) about.set(r.id, K.mains(r, [...usage().of.get(r.id).keys()])); return about.get(r.id); };
  // ---------- what is at home ----------
  const STATUS = { in: 'In stock', low: 'Low', out: 'Out', check: 'Check' }, MISS = { all: ['We have everything', 0], n3: ['Missing up to 3', 3], n5: ['Missing up to 5', 5] };
  let shelf_ = null;
  const itemKey = s => { const m = s && P.exact(s); return (m ? m.en : s || '').trim().toLowerCase(); }; // whole names only: "chicken spice" is not chicken
  function atHome() { // ingredient -> the best product we have for it
    if (!shelf_) { shelf_ = new Map();
      const put = (k, s, swap) => { const rank = (swap ? 2 : 0) + (s.status === 'low' ? 1 : 0), o = shelf_.get(k); if (k && (!o || rank < o.rank)) shelf_.set(k, { s, swap, rank }); };
      for (const s of db.stock || []) if (s.status === 'in' || s.status === 'low') { put(itemKey(s.counts), s, false); put(itemKey(s.swap), s, true); } }
    return shelf_;
  }
  const stocked = () => !!(db.stock && db.stock.length);
  const lacks = r => [...usage().of.get(r.id)].filter(([k]) => k !== 'water' && !atHome().has(k)).map(([k, m]) => ({ k, m }));
  const lineNote = i => { // what to say under one ingredient line
    const xs = P.matches(i).map(m => [m, atHome().get(m.en.toLowerCase())]).filter(([m]) => m.en !== 'Water'); if (!xs.length) return '';
    const no = xs.find(x => !x[1]); if (no) { const s = standIn(no[0].en); return '<i class="st-need">Not on the home list</i>' + (s ? `<i class="st-low">You could use ${esc(s.en.toLowerCase())}${s.note ? ', ' + esc(s.note) : ''}</i>` : ''); }
    const sw = xs.find(x => x[1].swap); if (sw) return `<i class="st-low">Use ${esc(sw[1].s.en)}</i>`;
    return xs.some(x => x[1].s.status === 'low') ? '<i class="st-low">Running low</i>' : '';
  };
  const sayMiss = r => { if (!r.ingredients.some(i => !i.head)) return ''; const n = lacks(r).length; return n ? 'Need ' + n : 'Have all'; };
  const statusPick = s => `<select class="stat ${s.status}" data-stat="${esc(s.id)}" aria-label="Status of ${esc(s.en)}">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === s.status ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const stockRow = s => `<div class="sk">${picOrAdd(itemKey(s.counts) || stockKey(s), s.en, stockKey(s))}<button data-do="stockitem" data-id="${esc(s.id)}"><b>${esc(s.en)}</b><small>${[s.nl && `<span lang="nl">${esc(s.nl)}</span>`, s.brand && esc(s.brand), esc(s.pack || ''), s.frozen && 'in the freezer'].filter(Boolean).join(', ')}</small>${s.best_before && s.status !== 'out' ? `<small${soon(s) ? ' class="why"' : ''}>${esc(dateLine(s))}</small>` : ''}${s.status === 'check' && s.note ? `<small class="why">${esc(s.note)}</small>` : ''}</button>${statusPick(s)}</div>`;
  function homeBox(r) {
    if (!stocked() || !r.ingredients.some(i => !i.head)) return '';
    const all = [...usage().of.get(r.id).keys()].filter(k => k !== 'water').length, xs = lacks(r);
    return `<section class="need"><h3>${xs.length ? `We have ${all - xs.length} of ${all}` : 'We have everything'}</h3>${xs.length ? `<p>Still needed. Tap anything you do have.</p><div class="tags">${xs.map(({ k, m }) => `<button data-do="gotit" data-k="${esc(k)}" aria-label="We have ${esc(m.en)}">${icon('plus')}${esc(m.en)}</button>`).join('')}</div>` : ''}</section>`;
  }
  // ---------- the grocery list ----------
  const planned = id => (db.plan || []).find(p => p.recipe_id === id);
  const NEED_SQL = 'The database needs the update from Claude first (the SQL file in the chat).';
  const groceries = () => window.Groceries.build({ plan: [...(db.plan || []), ...(F ? F.upcoming() : [])], recipes: db.recipes, stock: db.stock || [], rows: db.groceries || [], stockFor: k => atHome().get(k), keyOf: itemKey, P, T });
  const planBtn = r => { if (!r.ingredients.some(i => !i.head)) return ''; const p = planned(r.id); return `<button class="btn second" data-do="plan">${icon(p ? 'check' : 'cart')}${p ? 'On the grocery list' : 'Add to the grocery list'}</button>`; };
  // Where to buy it: the Albert Heijn product that also goes in the basket, then the links of other shops.
  const shopsOf = k => [...(db.ah || []).filter(a => a.key === k).map(a => ({ ah: true, shop: 'Albert Heijn', name: a.name || 'Product ' + a.product_id, url: 'https://www.ah.nl/producten/product/wi' + a.product_id })), ...(db.shops || []).filter(x => x.key === k)];
  const shopRows = (k, edit) => shopsOf(k).map(x => `<li><a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener noreferrer"><b>${esc(x.shop)}</b><small lang="nl">${esc(x.name)}</small></a>${edit ? `<button type="button" class="icon" data-do="unshop" data-k="${esc(k)}" data-id="${esc(x.ah ? '' : x.id)}" aria-label="Remove this link to ${esc(x.shop)}">${icon('close')}</button>` : ''}</li>`).join('');
  const shopBox = (k, m) => `<section class="shops"><h2>Where to buy</h2>${shopsOf(k).length ? `<ul>${shopRows(k, true)}</ul>` : '<p class="muted">No shop yet. Copy the link of the product in the shop, and paste it here.</p>'}<form data-form="shop" data-k="${esc(k)}" class="quick"><label class="search">${icon('link')}<input name="link" maxlength="2500" inputmode="url" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Link to a product in a shop" placeholder="Paste a shop link" enterkeyhint="done"></label></form>${m ? X.special(m.en, m.nl) : ''}</section>`;
  const packOf = o => { const s = o.stock && (db.stock || []).find(x => x.id === o.stock); return s ? stockKey(s) : ''; };
  const grocRow = (o, tip) => `<div class="gr${o.done ? ' done' : ''}"><button data-do="got" data-k="${esc(o.key)}" aria-pressed="${!!o.done}"><span class="tick">${icon('check')}</span>${foodPic(o.key, false, packOf(o))}<span><b>${esc(o.en || o.nl)}</b>${o.nl && o.nl !== o.en ? `<small lang="nl">${esc(o.nl)}</small>` : ''}${o.why.length ? `<small class="why">${esc(o.why.join(', '))}</small>` : ''}${typeof tip === 'string' ? shopsOf(o.key).filter(x => !x.ah).length ? `<small class="why">${esc(shopsOf(o.key).filter(x => !x.ah).map(x => x.shop).join(', '))}</small>` : tip.replace('Not at AH? ', '') : ''}</span><span class="amt">${esc(o.amt.en)}</span></button><button class="icon" data-do="gmore" data-k="${esc(o.key)}" aria-label="More for ${esc(o.en || o.nl)}">${icon('dots')}</button></div>`;
  // Often bought first; what is still at home goes last.
  function usualBox(items) {
    if (!db.usuals || !db.usuals.length) return '';
    const on = new Set(items.map(o => o.key)), home = u => { const a = atHome().get(u.key); return !!a && !a.swap && a.s.status === 'in'; };
    const xs = db.usuals.filter(u => !on.has(u.key)).sort((a, b) => home(a) - home(b) || b.times - a.times || a.en.localeCompare(b.en)); if (!xs.length) return '';
    return `<details class="more usual" ${ui.usual ? 'open' : ''}><summary>Our usuals (${xs.length})<span class="chev">${icon('down')}</span></summary><p class="muted">Tap to add. A tick means it is still at home.</p><div class="tags">${xs.map(u => `<button data-do="usual" data-k="${esc(u.key)}" aria-label="Add ${esc(u.en)}${home(u) ? ', still at home' : ''}">${icon(home(u) ? 'check' : 'plus')}${esc(u.en)}</button>`).join('')}</div></details>`;
  }
  const ahOf = o => (db.ah || []).find(x => x.key === o.key);
  const qtyOf = o => ui.qty[o.key] === undefined ? 1 : ui.qty[o.key];
  const ahRow = o => { const a = ahOf(o), n = qtyOf(o), name = esc(o.en || o.nl); return `<div class="gr ah" data-k="${esc(o.key)}"><button data-do="ahpick" data-k="${esc(o.key)}"><span><b>${name}</b><small${a ? ' lang="nl"' : ''}>${a ? esc(a.name || 'Product ' + a.product_id) : esc(o.nl)}</small>${o.amt.en ? `<small class="why">Needed: ${esc(o.amt.en)}</small>` : ''}${a ? '' : X.tip(o.en, o.nl)}</span></button>${a ? `<div class="step"><button data-do="aless" aria-label="Fewer ${name}" ${n < 1 ? 'disabled' : ''}>${icon('minus')}</button><span>${n || 'Skip'}</span><button data-do="amore" aria-label="More ${name}">${icon('plus')}</button></div>` : `<button class="link" data-do="ahpick" data-k="${esc(o.key)}">Choose</button>`}</div>`; };
  function shareText(items) { return items.filter(o => !o.done).map(o => (o.nl || o.en) + (o.amt.nl ? ', ' + o.amt.nl : '')).join('\n'); }
  async function lists() { const d = await S.loadLists(); Object.assign(db, d); shelf_ = null; }
  const setRow = (o, x) => ({ key: o.key, en: (o.en || '').slice(0, 120), nl: (o.nl || '').slice(0, 120), grp: P.GROUPS.includes(o.grp) ? o.grp : 'Other', ...x });
  const count = (get, list) => { const m = new Map(); for (const r of list || db.recipes) for (const v of [].concat(get(r))) if (v) m.set(v, (m.get(v) || 0) + 1); return m; };
  const active = f => [f.cat, f.cuisine, f.tag, f.max, f.min, f.extra, f.miss].filter(Boolean).length + f.main.length + f.has.length + f.not.length;
  const EXTRA = { photo: ['Has a photo', r => !!r.photo_path], video: ['Has a video', r => !!r.video_url], steps: ['Has written steps', r => r.steps.length > 0], todo: ['Still to complete', r => !r.ingredients.length || !r.steps.length], unrated: ['Not rated yet', r => !score(r.id)] };
  function passes(r, f) {
    const has = usage().of.get(r.id);
    return (!f.cat || r.category === f.cat) && (!f.cuisine || r.cuisine === f.cuisine) && (!f.tag || r.tags.includes(f.tag)) && (!f.max || (r.minutes && r.minutes <= f.max)) && (!f.min || score(r.id) >= f.min) &&
      (!f.extra || EXTRA[f.extra][1](r)) && f.main.every(k => mainsOf(r).includes(k)) && (!f.miss || (has.size > 0 && lacks(r).length <= MISS[f.miss][1])) && f.has.every(k => has.has(k)) && !f.not.some(k => has.has(k));
  }
  // Short words must start a word ("ui" is not "fruit"); longer ones also match other forms ("banaan" finds "bananen").
  function hits(hay, w) {
    if (w.length < 4) return (' ' + hay).includes(' ' + w);
    if (hay.includes(w)) return true;
    const stem = w.replace(/(?:en|es|s|e)$/, '').replace(/([aeou])\1/g, '$1'); return stem.length > 3 && hay.includes(stem);
  }
  const hayOf = r => T.norm([r.title, r.category, r.cuisine, r.tags.join(' '), ownerName(r), r.notes, ...r.ingredients.map(i => (i.en || i.head || '') + ' ' + (i.nl || '')), ...[...usage().of.get(r.id).values()].map(m => m.en + ' ' + m.nl)].join(' '));
  function found(f) {
    const q = T.norm(ui.q).split(' ').filter(Boolean);
    return db.recipes.filter(r => (ui.owner === 'all' || (ui.owner === 'both' ? !r.owner_id : r.owner_id === ui.owner)) && passes(r, f || ui.f)).filter(r => {
      if (!q.length) return true;
      const hay = hayOf(r); return q.every(w => hits(hay, w)); });
  }
  const photosOf = r => [r.photo_path, ...r.steps.map(s => s.photo)].filter(Boolean);
  const drop = ps => ps.forEach(p => S.dropPhoto(p).catch(console.error));
  async function reload() {
    use(await S.load());
    try { db.photos = await S.photoUrls([...db.recipes.flatMap(photosOf), ...(db.foods || []).map(f => f.photo_path)]); } catch (e) { console.error(e); }
  }
  function use(d) {
    Object.assign(db, d);
    for (const r of db.recipes) r.steps = r.steps.map(x => typeof x === 'string' ? { text: x } : x);
    for (const r of db.recipes) { r.tags = r.tags || []; r.category = r.category || ''; r.cuisine = r.cuisine || ''; }
    T.learn(db.names.map(n => [n.en, n.nl])); P.build(db.names); uses = null; about = null; shelf_ = null;
  }

  // ---------- moving between screens ----------
  const top = () => stack[stack.length - 1];
  function go(v, args) { top().y = scrollY; stack.push({ v, ...args }); try { history.pushState(stack.length, ''); } catch (e) { /* preview */ } render('f'); scrollTo(0, 0); }
  async function leave() {
    if (dirty && !(await ask('Leave without saving?', 'Your changes to this recipe will be lost.', 'Leave', 'Keep editing'))) return false;
    dirty = false; return true;
  }
  let homeward = false; // opened from the family home page, so Back goes there again
  async function back(n) {
    if (stack.length < 2 || !(await leave())) return;
    if (homeward && stack.length - (n || 1) <= 1) { location.href = '/family-recipes/home/'; return; }
    stack.length = Math.max(1, stack.length - (n || 1)); render('b'); scrollTo(0, top().y || 0); awake();
  }
  function home() { homeward = false; dirty = false; stack = [{ v: 'home' }]; render(); scrollTo(0, 0); }
  addEventListener('popstate', () => { if (stack.length > 1) { try { history.pushState(stack.length, ''); } catch (e) { /* preview */ } const d = $('dialog.seek'); if (d) d.close(); else if (!$('dialog')) back(); } });
  addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

  const quick = () => S.demo || member(S.me) ? `<span class="qk"><button class="icon" data-do="finder" aria-label="Search recipes">${icon('search')}</button><button class="icon hm" data-do="home" aria-label="All recipes">${icon('house')}</button></span>` : '';
  const bar = (title, extra) => `<header class="bar"><button class="icon" data-do="back" aria-label="Back">${icon('back')}</button><h1>${esc(title)}</h1>${extra || ''}${quick()}</header>`;
  const tabs = on => { const t = (k, i, l) => `<button data-do="${k}" ${on === k ? 'aria-current="page"' : ''}>${icon(i)}${l}</button>`; return `<nav class="tabs" aria-label="Main"><div>${t('home', 'book', 'Recipes')}${t('week', 'cal', 'Week')}${t('groceries', 'cart', 'Groceries')}${t('pantry', 'jar', 'Ingredients')}</div></nav>${on === 'home' ? `<button class="addnew" data-do="add">${icon('plus')}Add new recipe</button>` : on === 'pantry' ? `<button class="addnew" data-do="addnew">${icon('plus')}Add ingredients</button>` : ''}`; };
  const door = inner => `<main class="login"><div class="wrap">${inner}</div></main>`;
  const amt = (i, k) => K.amount(i, k, ui.metric), words = t => ui.metric ? K.warm(t) : t;
  const mixed = r => r.ingredients.some(K.canMetric) || r.steps.some(s => K.warm(s.text) !== s.text);
  const ingList = (r, k, home) => `<ul class="ing">${r.ingredients.map((i, n) => i.head ? `<li class="head">${esc(i.head)}</li>` : `<li><button data-do="tick" data-n="${n}" aria-pressed="${!!(ui.ticks[r.id] && ui.ticks[r.id].has(n))}"><span class="tick">${icon('check')}</span><span><b>${esc(i.en || i.nl)}</b>${i.note ? ' <em>' + esc(i.note) + '</em>' : ''}${i.en && i.nl ? `<small lang="nl">${esc(i.nl)}</small>` : ''}${home ? lineNote(i) : ''}</span><span class="amt">${esc(amt(i, k))}</span></button></li>`).join('')}</ul>`;
  // YouTube only loads after a tap, so nothing is sent to it before that.
  function videoBox(r) {
    if (top().v === 'cook' && X.timed(r)) return X.stage(r);
    const v = Web.youtube(r.video_url); if (!v) return '';
    if (S.demo) return `<a class="btn second" href="https://www.youtube.com/watch?v=${v.id}${v.start ? '&t=' + v.start : ''}" target="_blank" rel="noopener noreferrer">${icon('video')}Watch on YouTube</a>`;
    return `<div class="video" style="--dish:${window.Icons.dish(r).bg}">${window.Icons.dish(r).svg}<button data-do="play" data-v="${v.id}" data-t="${v.start}"><span>${icon('play')}</span>Play video</button></div>`;
  }
  const shot = s => s.photo && db.photos[s.photo] ? `<img alt="Photo of this step" loading="lazy" src="${esc(db.photos[s.photo])}">` : '';
  const stepOut = (s, photo) => ({ text: s.text, ...(photo ? { photo } : {}), ...window.Extras.clip(s) });
  const factor = r => ui.k[r.id] || (ui.serves[r.id] || r.servings || 1) / (r.servings || 1);
  const portions = r => { if (ui.k[r.id]) { const x = (r.servings || 1) * ui.k[r.id], s = String(Math.round(x * 10) / 10); return r.servings ? 'Serves ' + s : s + ' ×'; } const n = ui.serves[r.id] || r.servings || 1; return r.servings ? 'Serves ' + n : n + ' ×'; };
  const linked = t => esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,)]/g, u => Web.unsafe(u.replace(/&amp;/g, '&')) ? '(unsafe link blocked)' : `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</a>`);
  // "20 minutes", "1 hour", "1,5 uur" inside a step
  const stepMinutes = s => Math.min(1440, K.mins(s));

  function stepNeeds(r) {
    const seen = new Set(), k = factor(r);
    return K.inSteps(r.ingredients, r.steps).map(xs => xs.filter(x => !seen.has(x.n) && seen.add(x.n)).map(x => { const i = r.ingredients[x.n], q = amt(i, k); return q ? { q, name: i.en || i.nl, all: x.times > 1 } : null; }).filter(Boolean));
  }
  const needLine = xs => xs.length ? `<span class="uses">${xs.map(x => `<span><b>${esc(x.q)}</b> ${esc(x.name)}${x.all ? ' (in total)' : ''}</span>`).join('')}</span>` : '';
  // ---------- one step, cut into short actions ----------
  const TONES = ['#7a3e12', '#1d4a5c', '#855509', '#5b2340', '#7c2413', '#23304f', '#1f4a3a'];
  // Only cuts between sentences; every word stays. "Make the sauce: ..." gives the step its name.
  function parts(text) {
    let t = String(text).trim(), title = ''; const m = /^([^.:!?\n]{3,46}):\s+(?=\S)/.exec(t); if (m && !/\d$/.test(m[1])) { title = m[1]; t = t.slice(m[0].length); }
    const out = []; let from = 0, deep = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i]; if (c === '(') deep++; else if (c === ')') deep = Math.max(0, deep - 1);
      if (c === '\n' || /[.!?]/.test(c) && !deep && /^["”’')]*\s+["“‘'(]?[A-ZÀ-Ý0-9]/.test(t.slice(i + 1, i + 8)) && !/\b(approx|min|mins|tbsp|tsp|oz|lb|lbs|hr|hrs|no|vs|ca|e\.g|i\.e|st|dr|mr|mrs)$/i.test(t.slice(from, i))) { let e = i + 1; while (/["”’')]/.test(t[e] || '')) e++; out.push(t.slice(from, e).trim()); from = e; }
    }
    out.push(t.slice(from).trim()); const xs = [];
    for (const x of out) if (x) { if (xs.length && (x.length < 14 || /^\(/.test(x) && x.length < 60)) xs[xs.length - 1] += ' ' + x; else xs.push(x); }
    if (!title && xs.length > 1 && xs[0].length <= 38 && !/[(!?]/.test(xs[0])) title = xs.shift().replace(/\.$/, '');
    return { title, xs };
  }
  const stepText = t => { const p = parts(t); return `${p.title ? `<h3>${esc(p.title)}</h3>` : ''}${p.xs.map(x => `<p>${esc(x)}</p>`).join('')}`; };
  function cookParts(r) { // only these change between steps, so a playing video keeps playing
    const n = ui.step = Math.min(ui.step, r.steps.length - 1), N = r.steps.length, s = r.steps[n], t = stepMinutes(s.text), last = n === N - 1, p = parts(words(s.text)), solo = !p.title && p.xs.length === 1, need = stepNeeds(r)[n], own = s.photo && db.photos[s.photo], pic = own || r.photo_path && db.photos[r.photo_path];
    const on = i => ui.did.has(r.id + '.' + n + '.' + i);
    return {
      n, N, tone: TONES[n % TONES.length],
      prog: r.steps.map((_, i) => `<button data-do="tostep" data-n="${i}" aria-label="Go to step ${i + 1}"${i === n ? ' aria-current="step"' : ''}><i class="${i <= n ? 'on' : ''}"></i></button>`).join(''),
      now: `<article class="sc"><div class="art${pic ? '' : ' plain'}">${pic ? `<img alt="${own ? 'Photo of this step' : ''}" src="${esc(pic)}" style="--z:${own ? 1 : (1 + 1.500 * (N - 1 - n) / Math.max(1, N - 1)).toFixed(2)}">` : window.Icons.dish(r).svg}<span class="num"><b class="foil">${n + 1}</b></span></div><div class="in">
        ${p.title ? `<h2>${esc(p.title)}</h2>` : ''}${need.length ? `<div class="chipset">${need.map(x => `<span><b>${esc(x.q)}</b> ${esc(x.name)}${x.all ? ', in total' : ''}</span>`).join('')}</div>` : ''}
        ${solo ? `<p class="solo">${esc(p.xs[0])}</p>` : `<div class="todo">${p.xs.map((x, i) => `<button data-do="did1" data-n="${i}" aria-pressed="${on(i)}"><span class="ok">${icon('check')}</span><span>${esc(x)}</span></button>`).join('')}</div>`}
        ${t ? `<button class="time" data-do="timer" data-m="${t}" data-l="${esc('Step ' + (n + 1) + ', ' + r.title)}">${icon('clock')}<span><b>${time(t)}</b>Start the timer</span></button>` : ''}${F.ovenBtn(K.oven(r.steps).steps[n], 'time')}</div></article>`,
      nav: `<button class="back" data-do="prev" aria-label="Previous step" ${n ? '' : 'disabled'}>${icon('back')}</button><button class="on${!solo && p.xs.length && p.xs.every((_, i) => on(i)) ? ' ready' : ''}" data-do="${last ? 'done' : 'next'}">${last ? 'Finish' : 'Next step'}</button>`
    };
  }
  function turn(d) {
    const r = db.recipes.find(x => x.id === top().id), was = ui.step; ui.step = Math.max(0, Math.min(r.steps.length - 1, ui.step + d)); if (ui.step === was) return;
    const p = cookParts(r), el = $('.cook'), now = $('.now', el), old = $('.sc', now);
    $('.prog', el).innerHTML = p.prog; $('.count', el).textContent = 'Step ' + (p.n + 1) + ' of ' + p.N; el.style.setProperty('--c', p.tone); now.innerHTML = p.now; $('.nav', el).innerHTML = p.nav;
    if (old && !matchMedia('(prefers-reduced-motion: reduce)').matches) { old.classList.add('gone', d > 0 ? 'left' : 'right'); old.setAttribute('aria-hidden', 'true'); now.append(old); setTimeout(() => old.remove(), 650); $('.sc', now).classList.add(d > 0 ? 'rise' : 'drop'); }
    X.onTurn(r); el.scrollTo(0, 0); $('.nav .on', el).focus({ preventScroll: true });
  }
  let swipe = null; // a sideways swipe on the card turns the step
  root.addEventListener('pointerdown', e => { swipe = e.target.closest('.sc') && e.isPrimary ? [e.clientX, e.clientY] : null; });
  root.addEventListener('pointerup', e => { if (!swipe) return; const [x, y] = swipe, dx = e.clientX - x, dy = e.clientY - y; swipe = null; if (Math.abs(dx) > 64 && Math.abs(dx) > 1.6 * Math.abs(dy)) turn(dx < 0 ? 1 : -1); });
  root.addEventListener('pointercancel', () => { swipe = null; });

  // ---------- screens ----------
  const views = {
    login: () => door('<h1>' + window.Logo.tall + '</h1><form data-form="login"><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="btn">Sign in</button></form>'),
    stranger: () => door('<h1>No access yet</h1><p>You are signed in, but this account may not use Our Recipes. The person who manages the family can change that.</p><button class="btn" data-do="apps">Our apps</button><button class="btn second" data-do="signout">Sign out</button>'),

    home: () => `<div class="front"><div id="lead"></div><div class="shelf"><div class="wrap"><p class="folio">${window.FamilyApps ? `<button class="apps" data-do="apps" aria-label="Our apps"><svg width="32" height="24" viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M2 6h28M2 17h18"/></svg></button>` : ''}<button data-do="settings" aria-label="You and settings">${member(S.me) ? face(member(S.me)) : icon('person')}</button></p><h1>${window.Logo.side}</h1>${S.demo ? '<p class="demo">These are example recipes. Changes are not kept.</p>' : ''}</div></div>
      <div class="deep"><div class="wrap"><div class="find"><label class="search">${icon('search')}<input id="q" type="search" enterkeyhint="search" aria-label="Search recipes" placeholder="Dish, ingredient, tag…" value="${esc(ui.q)}"></label><button class="icon sift" data-do="filters" aria-label="Filters">${icon('filter')}<i id="fn" hidden></i></button></div>${F.shortcuts()}<div id="with"></div><div id="week"></div></div></div>
      <main class="wrap"><div id="picks"></div><div class="chips" role="group" aria-label="Whose recipes">${[['all', 'All', ''], ...db.members.map(m => [m.user_id, m.name, face(m)]), ['both', 'Both', '']].map(([k, l, a]) => `<button data-do="owner" data-k="${esc(k)}" aria-pressed="${ui.owner === k}">${a}${esc(l)}</button>`).join('')}</div>
      <div id="cats" class="cats" role="group" aria-label="Category"></div><div id="pills" class="pills"></div>
      <div class="sort"><span id="count" role="status"></span><label>Sort by <select id="sort">${Object.entries(SORTS).filter(([k]) => k !== 'home' || stocked()).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label></div>
      <div class="looks" role="group" aria-label="How to show the recipes">${Object.entries(LOOKS).map(([k, l]) => `<button class="icon" data-do="look" data-k="${k}" aria-pressed="${ui.look === k}" aria-label="${l}" title="${l}">${icon(k)}</button>`).join('')}</div>
      <div id="list" class="list"></div></main>${tabs('home')}</div>`,

    pantry: () => `<div>${bar('Ingredients')}<main class="page wide"><label class="search">${icon('search')}<input id="iq" type="search" aria-label="Search ingredients" placeholder="English or Dutch" value="${esc(ui.iq)}"></label>
      ${ui.shelf === 'home' ? checkBox() : ''}<div class="seg three" role="group" aria-label="Which ingredients"><button data-do="shelf" data-k="home" aria-pressed="${ui.shelf === 'home'}">At home</button><button data-do="shelf" data-k="used" aria-pressed="${ui.shelf === 'used'}">In recipes</button><button data-do="shelf" data-k="all" aria-pressed="${ui.shelf === 'all'}">Whole list</button></div><button class="btn second" data-do="buy">AH or elsewhere: choose and add links</button><button class="link" data-do="toko">Shops for special ingredients</button><div id="items"></div></main>${tabs('pantry')}</div>`,

    item: ({ k }) => {
      const u = usage().by.get(k), m = (u && u.item) || P.all().find(x => x.en.toLowerCase() === k) || { en: '', nl: '', group: 'Other' }, rs = (u ? u.ids : []).map(id => db.recipes.find(r => r.id === id)).filter(Boolean);
      const others = P.all().filter(x => x.en !== m.en).map(x => x.en).sort((a, b) => a.localeCompare(b));
      const kk = m.en.toLowerCase(), swaps = (t, xs) => xs.length ? `<section><h2>${t}</h2><ul class="swaps">${xs.map(x => `<li><button data-do="item" data-k="${esc(x.en.toLowerCase())}">${foodPic(x.en.toLowerCase())}<span><b>${esc(x.en)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ''}</span>${atHome().has(x.en.toLowerCase()) ? '<i>At home</i>' : ''}</button></li>`).join('')}</ul></section>` : '', ph = m.en ? Foods.photo(kk, true) : null, own = ownPhoto(kk);
      return bar(m.en || 'New ingredient') + `<main class="page wide">${m.en ? `<div class="foodshot">${picOrAdd(kk, m.en, '', true)}<div>${own ? '<p class="muted">Your own photo</p>' : ph ? `<p class="muted">Photo: <a href="${esc(ph.link)}" target="_blank" rel="noopener noreferrer">${ph.from}</a></p>` : '<p class="muted">No photo yet</p>'}${db.foods ? `${snap(kk, m.en, false, own ? 'Change my photo' : ph ? 'Use my own photo' : 'Add a photo')}${own ? `<button class="link" data-do="foodnophoto" data-k="${esc(kk)}">Remove my photo</button>` : ''}` : ''}</div></div>${shopBox(kk, m)}${swaps('Can be replaced by', Foods.instead(kk))}${swaps('Can replace', Foods.standsIn(kk))}` : ''}<form data-form="item" data-k="${esc(k)}">${m.en ? '' : newBox() + '<label>English name<input name="en" maxlength="80" required></label>'}<div class="two"><label>Dutch name<input name="nl" lang="nl" maxlength="80" value="${esc(m.nl)}" required></label><label>Group<select name="grp">${P.GROUPS.map(g => `<option ${g === m.group ? 'selected' : ''}>${g}</option>`).join('')}</select></label></div>
        ${m.en ? `<details class="more"><summary>This is the same as another ingredient<span class="chev">${icon('down')}</span></summary><label>Merge into<select name="same"><option value="">Do not merge</option>${others.map(o => `<option>${esc(o)}</option>`).join('')}</select></label></details>` : ''}<button class="btn second">Save ingredient</button></form>
        ${m.en ? `<div class="row"><h2>${rs.length ? 'Used in ' + rs.length + (rs.length === 1 ? ' recipe' : ' recipes') : 'Not used in a recipe yet'}</h2></div>${rs.length ? `<div class="list">${rs.map(card).join('')}</div>` : ''}` : ''}</main>`;
    },

    groceries: () => {
      const page = inner => `<div>${bar('Groceries', db.groceries ? `<button class="icon" data-do="share" aria-label="Share the list in Dutch">${icon('share')}</button>` : '')}<main class="page wide groc">${inner}</main>${tabs('groceries')}</div>`;
      if (!db.groceries) return page(`<p>${NEED_SQL} Your recipes and home list keep working.</p>`);
      const { items: xs, have } = groceries(), open = xs.filter(o => !o.done), done = xs.filter(o => o.done), there = open.filter(o => B.place(o.key) === 'else'), here = open.filter(o => !there.includes(o)), ps = db.plan.map(p => [p, db.recipes.find(r => r.id === p.recipe_id)]).filter(x => x[1]);
      return page(`<form data-form="grocery" class="quick"><label class="search">${icon('plus')}<input name="line" maxlength="120" data-sug="food" aria-label="Add to the list" placeholder="Add milk, 2 kg flour, wc-papier…" autocomplete="off" enterkeyhint="done"></label></form>
        ${usualBox(xs)}
        ${F.shop()}<section><div class="row"><h2>${db.meals ? 'Without a day' : 'Recipes to cook'}</h2>${ps.length > 1 ? '<button class="link" data-do="unplanall">Clear all</button>' : ''}</div>${ps.length ? `<div class="plans">${ps.map(([p, r]) => `<div data-id="${esc(r.id)}"><button class="pl" data-do="open" data-id="${esc(r.id)}"><b>${esc(r.title)}</b></button><div class="step"><button data-do="pless" aria-label="Fewer servings of ${esc(r.title)}">${icon(p.servings > 1 ? 'minus' : 'close')}</button><span>${r.servings ? 'Serves ' + p.servings : p.servings + ' ×'}</span><button data-do="pmore" aria-label="More servings of ${esc(r.title)}">${icon('plus')}</button></div></div>`).join('')}</div>` : '<p class="muted">Open a recipe and tap Plan, or Add to the grocery list. The app then adds only what you do not have at home.</p>'}</section>
        ${open.length ? P.GROUPS.map(g => { const in_ = here.filter(o => (P.GROUPS.includes(o.grp) ? o.grp : 'Other') === g); return in_.length ? `<section class="grp"><h2>${g}</h2><div>${in_.map(o => grocRow(o)).join('')}</div></section>` : ''; }).join('') : `<p>${done.length ? 'Everything is in the basket.' : 'Nothing to buy.'}</p>`}
        ${here.length && db.ah ? `<button class="btn" data-do="toah">Send to Albert Heijn</button>` : ''}
        ${there.length ? `<section class="grp there"><h2>Buy somewhere else</h2><div>${there.map(o => grocRow(o, X.tip(o.en, o.nl))).join('')}</div></section>` : ''}
        ${done.length ? `<section class="grp"><h2>In the basket</h2><div>${done.map(o => grocRow(o)).join('')}</div></section><button class="btn" data-do="putaway">Done shopping: put ${done.length} away</button>` : ''}
        ${have.length ? `<details class="more"><summary>Check at home (${have.length})<span class="chev">${icon('down')}</span></summary><p class="muted">These are on the home list. Tap one if you do not have enough.</p><div class="grp">${have.map(o => `<div class="gr"><button data-do="want" data-k="${esc(o.key)}"><span class="tick add">${icon('plus')}</span><span><b>${esc(o.en)}</b><small lang="nl">${esc(o.nl)}</small>${o.note ? `<small class="why">${esc(o.note)}</small>` : ''}</span><span class="amt">${esc(o.amt.en)}</span></button></div>`).join('')}</div></details>` : ''}`);
    },

    ah: () => {
      if (!db.ah || !db.groceries) return bar('Albert Heijn') + `<main class="page"><p>${NEED_SQL}</p></main>`;
      const every = groceries().items.filter(o => !o.done), other = every.filter(o => B.place(o.key) === 'else'), xs = every.filter(o => !other.includes(o)), yes = xs.filter(ahOf), no = xs.filter(o => !ahOf(o)), links = window.Groceries.baskets(yes.map(o => ({ id: ahOf(o).product_id, n: qtyOf(o) }))), tag = links.map(l => l.url).join();
      return bar('Send to Albert Heijn') + `<main class="page wide groc">
        ${yes.length ? `<section class="grp"><h2>Ready to send</h2><p class="muted">Check how many packs you want.</p><div>${yes.map(ahRow).join('')}</div></section>` : ''}
        ${no.length ? `<section class="grp"><h2>No product chosen yet</h2><p class="muted">Choose once which one you buy. The app remembers it.</p><div>${no.map(ahRow).join('')}</div></section>` : ''}
        ${xs.length ? '' : '<p>Nothing to buy at Albert Heijn.</p>'}
        ${other.length ? `<p class="muted">Not sent, because you buy it somewhere else: ${esc(other.map(o => o.en || o.nl).join(', '))}.</p>` : ''}
        ${ui.sent && ui.sent === tag ? '<p role="status"><b>You already sent this.</b> Sending it again adds everything a second time.</p>' : ''}
        ${links.map((l, i) => `<a class="btn" data-sent="${esc(tag)}" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">Put ${links.length > 1 ? `part ${i + 1} (${l.n})` : l.n + (l.n === 1 ? ' product' : ' products')} in the AH basket</a>`).join('')}</main>`;
    },

    newfood: () => bar('Add ingredients') + `<main class="page">${db.foods ? `<p>Take a photo of the front. The app reads the name and saves it with the photo. Then add the back and the side if you like: the date and the number in the pack are often there.</p><label class="btn file">${icon('photo')}Take a photo<input type="file" data-new="1" accept="image/*" capture="environment"></label><label class="btn second file">${icon('grid')}Choose photos you already took<input type="file" data-new="1" accept="image/*" multiple></label><p class="muted">Another brand or size of the same ingredient is added to it as its own pack.</p><div id="newdone">${newDone()}</div><ul class="newlist" id="newlist">${newList()}</ul>` : `<p>${NEED_SQL}</p>`}<h2>From a receipt</h2><p class="muted">One photo of the receipt adds all the food on it.</p><button class="btn second" data-do="receipt">${icon('note')}Read a receipt</button><button class="link" data-do="newform">Type it instead</button></main>`,

    pack: ({ id, n }) => {
      const s = db.stock.find(x => x.id === id), p = s && packsOf(s).find(y => y.n === n), k = s && stockKey(s); if (!p) return bar('Pack') + '<main class="page"><p>This pack was removed.</p></main>';
      const shot = side => { const f = photoAt(k, n, side), u = f && db.photos[f.photo_path], w = side || 'front', key = Q.key(k, n, side); return `<li>${u ? `<img alt="${w}" src="${esc(u)}">` : `<i>${icon('photo')}</i>`}<span>${w[0].toUpperCase() + w.slice(1)}</span>${snap(key, k, false, u ? 'Change' : 'Add')}${u ? `<button class="link" data-do="foodnophoto" data-k="${esc(key)}">Remove</button>` : ''}</li>`; };
      const others = packsOf(s).filter(y => y.n !== n && Q.SIDES.some(d => !photoAt(k, y.n, d)) && photoAt(k, y.n)), any = ['', ...Q.SIDES].some(d => photoAt(k, n, d));
      return bar(s.en) + `<main class="page"><ul class="packs">${['', ...Q.SIDES].map(shot).join('')}</ul>${any ? `<button class="link" data-do="packread" data-n="${n}">Read brand, size and date from the photos</button>` : ''}
        <form data-form="pack"><label>Brand<input name="brand" maxlength="80" value="${esc(p.brand)}" autocomplete="off"></label><div class="two"><label>In the pack<input name="size" maxlength="60" value="${esc(p.size)}" placeholder="5 x 16 g" autocomplete="off"></label><label>How many<input name="count" type="number" inputmode="numeric" min="0" max="999" value="${Q.amount(p)}"></label></div><label>Keeps until<input name="date" type="date" value="${esc(p.date)}"></label><button class="btn">Save</button></form>
        <button class="btn second" data-do="packout">${p.out ? 'We have this pack again' : 'This pack is used up'}</button>
        ${photoAt(k, n) && !photoAt(k, n, 'back') && !photoAt(k, n, 'side') && others.length ? `<section><h2>Not a separate pack?</h2><p class="muted">When this photo shows the back or side of another pack, put them together.</p>${others.map(y => `<button class="link" data-do="packjoin" data-to="${y.n}">It belongs to ${esc(Q.title(y))}</button>`).join('')}</section>` : ''}
        <button class="btn plain" data-do="packdrop">Remove this pack</button></main>`;
    },

    stockcheck: () => bar('Stock check') + (!many() ? `<main class="page"><p>${NEED_SQL}</p></main>` : `<main class="page" id="check"><p>Set how many there are. When it is right already, tap “This is right”.</p><div id="checkhead">${checkHead()}</div>${P.GROUPS.map(g => { const xs = db.stock.filter(s => grpOf(s) === g).sort((a, b) => a.en.localeCompare(b.en)); return xs.length ? `<details class="more"${xs.some(s => !checkAt().ids.includes(s.id)) && ui.checkg === g ? ' open' : ''} data-g="${esc(g)}"><summary>${esc(g)}<small>${xs.length}</small><span class="chev">${icon('down')}</span></summary><ul class="checks">${xs.map(checkRow).join('')}</ul><button class="btn second" data-do="cntall" data-g="${esc(g)}">All the others here are right</button></details>` : ''; }).join('')}<div class="dock"><button class="btn" data-do="cntdone">Finish the stock check</button></div></main>`),

    receipt: a => bar('From a receipt') + `<main class="page">${a.busy ? '<p role="status">Reading the receipt… this can take half a minute.</p>' : ui.bill ? billRows() : `<p>Take a photo of the receipt, straight from above. For a long one, use more photos. A screenshot or PDF of the receipt in the AH app works too.</p><label class="btn file">${icon('photo')}Take a photo<input type="file" data-receipt="1" accept="image/*" capture="environment"></label><label class="btn second file">${icon('grid')}Choose photos or a PDF<input type="file" data-receipt="1" accept="image/*,application/pdf" multiple></label><p class="muted">Google AI reads the receipt. The app does not save the receipt itself. If your card or Bonus number is on it, fold or cover that part first.</p>`}</main>`,

    stockitem: ({ id, name }) => {
      const s = (db.stock || []).find(x => x.id === id) || { en: name || '', nl: name ? T.toDutch(name) : '', brand: '', grp: 'Other', status: 'in', note: '', counts: '', swap: '' };
      if (id && !s.id) return bar('Ingredient') + '<main class="page"><p>This item was removed.</p></main>';
      const all = P.all().map(x => x.en).sort((a, b) => a.localeCompare(b)), show = v => v ? (P.exact(v) || { en: v }).en : '', ks = s.id ? [itemKey(s.counts), itemKey(s.swap)] : [], rs = [...new Set(ks.flatMap(k => (usage().by.get(k) || { ids: [] }).ids))].map(i => db.recipes.find(r => r.id === i));
      return bar(s.en || 'New at home') + `<main class="page wide">${s.id ? `<div class="foodshot">${picOrAdd(itemKey(s.counts) || stockKey(s), s.en, stockKey(s), true)}<div>${db.foods && s.id ? snap(stockKey(s), s.en, false, ownPhoto(stockKey(s)) ? 'Change my photo' : 'Photo of our own pack') + (ownPhoto(stockKey(s)) ? `<button class="link" data-do="foodnophoto" data-k="${esc(stockKey(s))}">Remove my photo</button>` : '') : ''}<button class="link" data-do="item" data-k="${esc(itemKey(s.counts) || s.en.toLowerCase())}">${icon('swap')}What can replace it</button>${s.id && window.FamilyApps && window.FamilyApps.label && window.FamilyApps.may('labels') ? `<a class="link" style="text-decoration:none" href="${esc(window.FamilyApps.label([{ a: s.en }]))}">${icon('tag')}Print a label</a>` : ''}</div></div>${many() ? packList(s) : ''}` : ''}<form data-form="stock" data-id="${esc(s.id || '')}">${s.id ? '' : newBox()}<fieldset><legend>Status</legend><div class="own four">${Object.entries(STATUS).map(([v, l]) => `<label style="--c:#111111"><input type="radio" name="status" value="${v}" ${s.status === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>
        <label>Name<input name="en" maxlength="120" value="${esc(s.en)}" data-sug="food" autocomplete="off" required></label>${s.id && many() ? `<label>Dutch name<input name="nl" lang="nl" maxlength="120" value="${esc(s.nl)}"></label>` : `<div class="two"><label>Dutch name<input name="nl" lang="nl" maxlength="120" value="${esc(s.nl)}"></label><label>Brand<input name="brand" maxlength="120" value="${esc(s.brand)}"></label></div>`}
        <label>Group<select name="grp">${P.GROUPS.map(g => `<option ${g === s.grp ? 'selected' : ''}>${g}</option>`).join('')}</select></label>${s.id && 'pack' in s && !many() ? `<div class="two"><label>Keeps until<input name="best_before" type="date" value="${esc(s.best_before || '')}"></label><label>In the pack<input name="pack" maxlength="60" value="${esc(s.pack)}" placeholder="5 x 16 g" autocomplete="off"></label></div>` : ''}
        <label>In recipes this is<input name="counts" data-sug="food" autocomplete="off" maxlength="120" value="${esc(show(s.counts))}" placeholder="Same as the name"></label><label>Can also replace<input name="swap" data-sug="food" autocomplete="off" maxlength="120" value="${esc(show(s.swap))}" placeholder="Nothing"></label>${(xs => xs.length ? `<div class="hints"><small>Suggestions</small><div class="tags">${xs.map(x => `<button type="button" data-do="swapfill" data-v="${esc(x.en)}">${esc(x.en)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</button>`).join('')}</div></div>` : '')(Foods.standsIn(itemKey(s.counts) || s.en).slice(0, 6))}
        ${db.meals ? `<label class="check"><input type="checkbox" name="frozen" ${s.frozen ? 'checked' : ''}><span>In the freezer</span></label>` : ''}<label>Note<textarea name="note" rows="2" maxlength="500">${esc(s.note)}</textarea></label><button class="btn">Save</button>${s.id ? '<button type="button" class="btn plain" data-do="stockdrop">Remove from the list</button>' : ''}</form>
        ${s.id ? (many() ? '' : packBox(stockKey(s))) + shopBox(itemKey(s.counts) || stockKey(s)) : ''}${s.id ? `<div class="row"><h2>${rs.length ? 'Useful for ' + rs.length + (rs.length === 1 ? ' recipe' : ' recipes') : 'Not used in a recipe yet'}</h2></div>${rs.length ? `<div class="list">${rs.map(card).join('')}</div>` : ''}` : ''}</main>`;
    },

    import: () => {
      const k = ui.pack, n = k ? k.picked.size : 0;
      return bar('Import a recipe file') + `<main class="page">${!k ? `<p>Choose the recipe file that Claude made from your OneNote export.</p><label class="btn file">${icon('box')}Choose the file<input type="file" id="pack" accept=".json,application/json"></label>` : `
        <fieldset><legend>Whose recipes are these?</legend><div class="own">${[...db.members.map(m => [m.user_id, m.name, m.color]), ['', 'Both', '#111111']].map(([v, l, c]) => `<label style="--c:${esc(c)}"><input type="radio" name="packowner" value="${esc(v)}" ${k.owner === v ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></fieldset>
        <div><div class="row"><b>${n} of ${k.recipes.length} selected</b><button class="link" data-do="packall">${n ? 'Select none' : 'Select all new'}</button></div><div class="picks">${k.recipes.map((r, i) => `<label><input type="checkbox" data-pack="${i}" ${k.picked.has(i) ? 'checked' : ''}><span>${esc(r.title)}<small>${esc([r.category, r.ingredients.length ? r.ingredients.filter(x => !x.head).length + ' ingredients' : r.video_url ? 'video only' : 'link only'].filter(Boolean).join(', '))}</small></span>${k.have.has(r.onenote_id) ? '<small>Already added</small>' : ''}</label>`).join('')}</div></div>
        ${k.old.length ? `<div><div class="row"><b>Old pages to remove</b></div><p class="muted">The recipes above replace these. Removing them cannot be undone. Clear the tick to keep one.</p><div class="picks">${k.old.map(x => `<label><input type="checkbox" data-gone="${esc(x.r.id)}" ${k.gone.has(x.r.id) ? 'checked' : ''}><span>${esc(x.r.title)}${score(x.r.id) ? '<small>Has a rating, which goes too</small>' : ''}</span></label>`).join('')}</div></div>` : ''}
        ${k.kin.length ? `<label class="check"><input type="checkbox" data-kin="1" ${k.sort ? 'checked' : ''}><span>Set the cuisine of ${k.kin.length} recipes</span></label>` : ''}
        <div class="dock"><button class="btn" data-do="unpack" ${n || k.gone.size || k.sort ? '' : 'disabled'}>${!n && !k.gone.size && k.sort ? 'Set the cuisines' : n ? 'Import ' + n + (n === 1 ? ' recipe' : ' recipes') + (k.gone.size ? ', remove ' + k.gone.size : '') : k.gone.size ? 'Remove ' + k.gone.size + (k.gone.size === 1 ? ' old page' : ' old pages') : 'Select a recipe'}</button></div>`}</main>`;
    },

    recipe: ({ id }) => {
      const r = db.recipes.find(x => x.id === id); if (!r) return bar('Recipe') + '<main class="page"><p>This recipe was removed.</p></main>';
      const s = score(id);
      const from = { onenote: 'From OneNote', web: 'From a website', photo: 'From a photo', file: 'From a file' }[r.source];
      return `<main><div class="hero" style="--dish:${window.Icons.dish(r).bg}">${picture(r)}<div class="over"><button class="icon" data-do="back" aria-label="Back">${icon('back')}</button><span class="qk"><button class="icon" data-do="finder" aria-label="Search recipes">${icon('search')}</button><button class="icon" data-do="home" aria-label="All recipes">${icon('house')}</button><button class="icon" data-do="edit" aria-label="Edit recipe">${icon('edit')}</button></span></div></div>
        <div class="sheet"><div class="wrap"><h1>${esc(r.title)}</h1><p class="who">${faces(r)}${r.owner_id ? esc(ownerName(r)) + "'s recipe" : 'Our recipe'}</p>
        ${r.category || r.cuisine || r.tags.length ? `<div class="tags">${[['cat', r.category], ['cuisine', r.cuisine], ...r.tags.map(t => ['tag', t])].filter(x => x[1]).map(([k, v]) => `<button data-do="jump" data-k="${k}" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>` : ''}
        ${F.did(r)}<div class="key"><div><b>${r.minutes ? time(r.minutes) : 'Not set'}</b><span>Time</span></div><div><b>${r.ingredients.filter(i => !i.head).length}</b><span>Ingredients</span></div><div><b>${s ? s.toFixed(1) : 'None'}</b><span>Rating</span></div></div>
        ${F.gapBox(r)}<div class="cols"><div><div class="row"><h2>Ingredients</h2><div class="step"><button data-do="less" aria-label="Fewer servings">${icon('minus')}</button><span>${portions(r)}</span><button data-do="more" aria-label="More servings">${icon('plus')}</button></div></div>
        <div class="adj">${r.ingredients.some(i => !i.head && T.numbers(i.amount).length) ? `<button class="link" data-do="${ui.k[r.id] ? 'unscale' : 'scale'}">${ui.k[r.id] ? 'Back to the normal amounts' : 'We have a different amount'}</button>` : ''}${mixed(r) ? `<button class="link" data-do="metric">${ui.metric ? 'Show as written, in cups or °F' : 'Show in grams and °C'}</button>` : ''}</div>${homeBox(r)}${r.ingredients.length ? ingList(r, factor(r), stocked()) + planBtn(r) : safeUrl(r.source_url) ? `<p>Only the link was saved so far.</p>${S.demo ? '' : '<button class="btn" data-do="fill">Get the recipe from the website</button>'}` : '<p class="muted">No ingredients yet. Edit the recipe to add them.</p>'}</div>
        <div>${r.video_url ? `<h2>Video</h2>${videoBox(r)}${X.tools(r)}` : ''}${r.steps.length ? `<h2>${r.steps.length === 1 ? 'One step' : (['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][r.steps.length] || r.steps.length) + ' steps'}</h2>${F.ovenBtn(K.oven(r.steps).main)}<ol class="method">${(needs => r.steps.map((x, i) => `<li style="--c:${TONES[i % TONES.length]}"><b class="foil" aria-hidden="true">${i + 1}</b><div>${stepText(words(x.text))}${needLine(needs[i])}${shot(x)}${X.watch(r, i)}</div></li>`).join(''))(stepNeeds(r))}</ol>` : ''}
        ${r.notes ? `<h2>Notes</h2><p class="notes">${linked(words(r.notes))}</p>` : ''}
        ${X.foodBox(r)}
        ${F.made(r)}
        <h2>What we think</h2><section class="rate">${db.members.map(m => { const v0 = (db.ratings.find(x => x.recipe_id === id && x.user_id === m.user_id) || {}).stars || 0; const mine = m.user_id === S.me;
          return `<div><span class="name">${face(m)}${esc(m.name)}</span><span class="stars" ${mine ? 'role="group" aria-label="Your rating"' : `role="img" aria-label="${v0 ? v0 + ' of 5 stars' : 'Not rated'}"`}>${[1, 2, 3, 4, 5].map(v => mine ? `<button data-do="rate" data-v="${v}" aria-label="${v} star${v > 1 ? 's' : ''}" aria-pressed="${v === v0}">${star(v <= v0)}</button>` : `<i>${star(v <= v0)}</i>`).join('')}</span></div>`; }).join('')}</section>
        ${from || safeUrl(r.source_url) ? `<p class="muted">${from || ''}${from && safeUrl(r.source_url) ? '. ' : ''}${safeUrl(r.source_url) ? `<a href="${esc(r.source_url)}" target="_blank" rel="noopener noreferrer">Open the original page</a> (${esc(Web.host(r.source_url))}) <button class="link" data-do="cutlink">Remove this link</button>` : ''}</p>` : ''}
        ${safeUrl(r.source_url) ? `<p class="onlyprint">${esc(r.source_url)}</p>` : ''}<button class="btn plain" data-do="delete">Delete recipe</button></div></div></div></div>
        ${r.steps.length ? `<div class="dock"><button class="btn" data-do="cook">Start cooking</button></div>` : ''}</main>`;
    },

    cook: ({ id }) => {
      const r = db.recipes.find(x => x.id === id), p = cookParts(r), pic = r.photo_path && db.photos[r.photo_path];
      return `<main class="cook" style="--c:${p.tone}"><div class="haze" aria-hidden="true">${pic ? `<img alt="" src="${esc(pic)}">` : ''}</div><header><button class="round" data-do="back" aria-label="Back to the recipe">${icon('back')}</button><h1><small>${esc(r.title)}</small><span class="count" role="status">Step ${p.n + 1} of ${p.N}</span></h1><span class="qk"><button class="round" data-do="finder" aria-label="Search recipes">${icon('search')}</button><button class="round" data-do="allsteps" aria-label="See all steps">${icon('list')}</button></span></header>
        <div class="prog">${p.prog}</div>${X.timed(r) ? `<div class="stage">${videoBox(r)}</div>` : ''}<div class="now" aria-live="polite">${p.now}</div>
        ${r.video_url && !X.timed(r) ? `<details><summary>Video<span class="chev">${icon('down')}</span></summary>${videoBox(r)}</details>` : ''}
        <details><summary>Ingredients${r.servings ? ' for ' + (ui.serves[id] || r.servings) : ''}<span class="chev">${icon('down')}</span></summary>${ingList(r, factor(r))}</details>
        <div class="nav">${p.nav}</div></main>`;
    },

    web: () => bar('From a link') + (S.demo ? `<main class="page"><h2>This works once the app is live</h2><p>Then you paste a link, and the app brings over the ingredients, steps, photos and video. For now you can paste the text of a recipe.</p><button class="btn" data-do="paste">Paste text</button></main>`
      : `<main class="page"><form data-form="web"><label>Link to a recipe, a YouTube video or a post<input id="link" type="url" inputmode="url" autocapitalize="off" autocorrect="off" placeholder="https://" required></label><p class="muted">Posts on Instagram, TikTok, Facebook and Pinterest work too, when the post itself holds the recipe.</p><button class="btn">Get the recipe</button><p id="busy" role="status" class="muted"></p></form></main>`),

    add: () => {
      const o = (act, k, t, d) => `<button class="opt" data-do="${act}">${icon(k)}<span><b>${t}</b><small>${d}</small></span></button>`;
      return bar('Add a recipe') + `<main class="page">${o('onenote', 'note', 'From OneNote', 'Bring over a whole section at once')}${o('web', 'globe', 'From a link', 'A website, YouTube, Instagram, TikTok or Pinterest')}${o('scan', 'photo', 'From a photo or file', 'A cookbook page, a screenshot, a PDF or a Word document')}${o('paste', 'paste', 'Paste text', 'From OneNote, a website or a message')}${o('blank', 'edit', 'Type it in', 'Start from an empty recipe')}${o('packfile', 'box', 'Import a recipe file', 'Many recipes at once')}${linkOnly().length || linkIdeas().length ? o('links', 'link', 'Complete recipes with only a link', linkOnly().length + ' to complete, and check for dead links') : ''}</main>`;
    },

    scan: () => bar('From a photo or file') + (S.demo ? `<main class="page"><h2>This works in the real app</h2><p>Take a photo of a cookbook page or a handwritten recipe, and Google AI fills in the recipe with the Dutch names.</p></main>`
      : `<main class="page"><p>One recipe at a time: a cookbook page, a handwritten card, a screenshot, a PDF, a Word document or a video. You can choose several files when the recipe runs over more pages.</p><label class="btn file">${icon('photo')}Take or choose photos<input type="file" id="scan" accept="image/*" multiple></label><label class="btn file second">${icon('paste')}Choose a PDF or Word document<input type="file" id="scanpdf" accept="application/pdf,.pdf,.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword" multiple></label><label class="btn file second">${icon('grid')}Choose a video<input type="file" id="scanvid" accept="video/*"></label><p id="busy" role="status" class="muted"></p><p class="muted">For a TikTok or Instagram video, save it to your phone first. Google AI watches and listens to it, up to 45 MB. Amounts only come along when they are said or shown.</p><p class="muted">The files go to Google AI to be read. You check the result before it is saved.</p></main>`),

    sites: () => {
      const xs = sites(), bad = xs.filter(x => x.why);
      return bar('Links in recipes') + `<main class="page">${bad.length ? `<div class="warn"><p><b>${several(new Set(bad.flatMap(x => [...x.rs])).size)} with an unsafe link.</b> The app blocks these links, so nobody can tap them.</p><button class="btn" data-do="cutsite" data-h="">Remove the unsafe links</button></div>` : '<p>No unsafe links found.</p>'}
        <p class="muted">All websites your recipes link to. If one looks strange when you open it, remove it here.</p><ul class="linklist">${xs.map(x => `<li><span class="pl"><b>${esc(x.host)}</b><small class="${x.why ? 'st-need' : ''}">${x.why ? 'Blocked: ' + x.why + '. ' : ''}${esc([...x.rs].slice(0, 3).map(r => r.title).join(', '))}${x.rs.size > 3 ? ' and ' + (x.rs.size - 3) + ' more' : ''}</small></span><button class="link" data-do="cutsite" data-h="${esc(x.host)}" aria-label="Remove the links to ${esc(x.host)}">Remove</button></li>`).join('')}</ul></main>`;
    },
    links: () => {
      const L = ui.links, xs = linkOnly(), n = xs.length;
      const say = { ok: 'Completed', blocked: 'Website blocks it', dead: 'Link is dead', down: 'Website did not answer, try again later', none: 'No recipe on the page', live: 'Link works', busy: 'Busy…' };
      const line = x => `<li><button class="pl" data-do="open" data-id="${esc(x.id)}"><b>${esc(x.title)}</b><small class="${x.state === 'dead' ? 'st-need' : ''}">${say[x.state] || 'Waiting'}</small></button><a class="link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open link</a></li>`;
      return bar('Recipes with only a link') + `<main class="page">${S.demo ? '<p>This works in the real app.</p>' : !L ? n ? `<p>${n} ${n === 1 ? 'recipe has' : 'recipes have'} only a link${linkIdeas().length ? ', and ' + linkIdeas().length + ' idea pages hold links' : ''}. The app visits each page, saves the ingredients and the steps, and checks which links still work.</p><button class="btn" data-do="links-go">Complete them all</button>` : '<p>Every recipe has its ingredients or steps.</p>' + (linkIdeas().length ? '<button class="btn second" data-do="links-go">Check the links on the idea pages</button>' : '')
        : `<div class="going"><b role="status">${L.done < L.rows.length ? `Checked ${L.done} of ${L.rows.length}` : `Done: ${L.rows.filter(x => x.state === 'ok').length} completed`}</b><i><span style="width:${Math.round(100 * L.done / L.rows.length)}%"></span></i></div>${L.done < L.rows.length ? '<p class="muted">Keep this screen open.</p>' : L.rows.some(x => /blocked|none/.test(x.state)) ? '<p>For the ones that did not work: open the link, copy the recipe text, then open the recipe here, tap the pencil and add it. A screenshot through From a photo or PDF works too.</p>' : ''}${L.done >= L.rows.length && L.rows.some(x => x.state === 'dead') ? `<button class="btn" data-do="links-drop">Remove ${L.rows.filter(x => x.state === 'dead').length} dead ${L.rows.filter(x => x.state === 'dead').length === 1 ? 'link' : 'links'}</button><p class="muted">A recipe that has nothing but a dead link goes from the list. Open a link first if you want to be sure.</p>` : ''}<ul class="linklist">${L.rows.map(line).join('')}</ul>`}</main>`;
    },

    paste: () => bar('Paste text') + `<main class="page"><form data-form="paste"><label>The whole recipe<textarea id="pasted" rows="14" required placeholder="Pancakes&#10;Serves 4&#10;&#10;Ingredients&#10;200 g flour&#10;2 eggs&#10;&#10;Method&#10;Mix and bake."></textarea></label><p class="muted">You check the result before it is saved.</p><button class="btn">Read the recipe</button><p id="busy" role="status" class="muted"></p></form></main>`,

    onenote: () => {
      if (S.demo || !ON.ready()) return bar('OneNote') + `<main class="page"><h2>OneNote is not connected yet</h2><p>It needs a one-time registration with Microsoft. Until then you can copy a recipe in OneNote and paste it here.</p><button class="btn" data-do="paste">Paste text</button></main>`;
      if (!ON.account()) return bar('OneNote') + `<main class="page"><p>Sign in with the Microsoft account that has your recipes. The app can read your notes but never change them.</p><button class="btn" data-do="ms-in">Sign in to Microsoft</button></main>`;
      const have = new Set(db.recipes.map(r => r.onenote_id).filter(Boolean)), k = ui.picked.size;
      return bar('OneNote') + `<main class="page"><p class="muted">Signed in as ${esc(ON.account())}. <button class="link" data-do="ms-out">Use another account</button></p>
        ${!ui.sections ? '<p role="status">Getting your notebooks…</p>' : !ui.sections.length ? '<p>No notebooks found in this account.</p>' : `<label>Notebook and section<select id="section"><option value="">Choose a section</option>${ui.sections.map(s => `<option value="${esc(s.id)}" ${s.id === ui.section ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`}
        ${ui.section && !ui.pages ? '<p role="status">Getting the pages…</p>' : ''}
        ${ui.pages ? ui.pages.length ? `<div><div class="row"><b>${k} of ${ui.pages.length} selected</b><button class="link" data-do="pick-all">${k ? 'Select none' : 'Select all new'}</button></div><div class="picks">${ui.pages.map(p => `<label><input type="checkbox" data-page="${esc(p.id)}" ${ui.picked.has(p.id) ? 'checked' : ''}><span>${esc(p.title || 'Untitled page')}</span>${have.has(p.id) ? '<small>Already added</small>' : ''}</label>`).join('')}</div></div><button class="btn" data-do="import" ${k ? '' : 'disabled'}>${k ? 'Read ' + k + (k === 1 ? ' page' : ' pages') : 'Select a page'}</button>` : '<p>This section has no pages.</p>' : ''}</main>`;
    },

    edit: () => {
      const d = draft, q = ui.queue.length, pic = d.preview || (d.photo_path && db.photos[d.photo_path]);
      return bar(d.id ? 'Edit recipe' : q ? `Check ${ui.at + 1} of ${q}` : 'New recipe', q ? '<button type="button" class="link" data-do="skip">Skip page</button>' : '') + `<main class="page editing"><form data-form="recipe" id="form" novalidate>
        ${d.warn ? `<p class="warn">${esc(d.warn)}</p>` : ''}
        <label>Name<input name="title" value="${esc(d.title)}" maxlength="200" required></label>
        <fieldset><legend>Whose recipe is it?</legend><div class="own">${[...db.members.map(m => [m.user_id, m.name, m.color]), ['', 'Both', '#111111']].map(([v, l, c]) => `<label style="--c:${esc(c)}"><input type="radio" name="owner" value="${esc(v)}" ${(d.owner_id || '') === v ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></fieldset>
        <div class="two"><label>Category<select name="category"><option value="">None</option>${[...new Set([...CATS, d.category].filter(Boolean))].map(c => `<option ${c === d.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label>Cuisine<input name="cuisine" maxlength="40" list="cuisines" value="${esc(d.cuisine)}"></label></div><datalist id="cuisines">${[...count(r => r.cuisine).keys()].sort().map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <label>Tags, separated by commas<input name="tags" value="${esc((d.tags || []).join(', '))}" placeholder="Vegetarian, Oven" autocapitalize="words"></label>
        <div class="two"><label>Serves<input name="servings" type="number" inputmode="numeric" min="1" max="99" value="${esc(d.servings || '')}"></label><label>Minutes<input name="minutes" type="number" inputmode="numeric" min="1" max="6000" value="${esc(d.minutes || '')}"></label></div>
        <h2>Ingredients</h2><div><p class="muted" style="margin-bottom:12px">Dutch names are filled in when known. Tap a line to change it.</p><div id="rows">${d.ingredients.map(rowHtml).join('')}</div></div>
        <div class="two"><button type="button" class="btn second" data-do="row">Add ingredient</button><button type="button" class="btn second" data-do="head">Add heading</button></div>
        <h2>Method</h2><div><p class="muted" style="margin-bottom:6px">Each step can have its own photo.</p><div id="steps">${(shots.clear(), d.steps).map(stepHtml).join('')}</div></div><button type="button" class="btn second" data-do="addstep">Add step</button>
        <h2>Extras</h2><div class="photo"><div id="shot">${pic ? `<img alt="Recipe photo" src="${esc(pic)}">` : ''}</div><label class="btn second file">${icon('photo')}${pic ? 'Change main photo' : 'Add a main photo'}<input type="file" id="photo" accept="image/*"></label>${pic ? '<button type="button" class="btn plain" data-do="nophoto">Remove photo</button>' : ''}</div>
        <label>YouTube video<input name="video_url" type="url" inputmode="url" placeholder="Paste a YouTube link" value="${esc(d.video_url)}"></label>
        <label>Notes<textarea name="notes" rows="3">${esc(d.notes)}</textarea></label>
        <label>Link to the original<input name="source_url" type="url" inputmode="url" placeholder="https://" value="${esc(d.source_url)}"></label>
        <div class="dock"><button class="btn" id="save">${q && ui.at < q - 1 ? 'Save and check next' : 'Save recipe'}</button></div></form></main>`;
    },

    settings: () => { const m = member(S.me); return `<div>${bar('You')}<main class="page" style="padding-bottom:110px">${m ? `<div class="row" style="justify-content:flex-start">${face(m)}<h2>${esc(m.name)}</h2></div><p class="muted">${db.recipes.filter(r => r.owner_id === S.me).length} of the ${db.recipes.length} recipes are yours.</p>` : ''}${S.demo ? '<p>Backup, password and sign out appear here in the real app.</p>' : `<h2>Better photos</h2><p class="muted" id="hdsay" role="status">Enlarges and sharpens the photos and corrects light and colour. The originals stay. New photos get this by themselves.</p><button class="btn second" data-do="better">${ui.hd ? 'Stop' : 'Improve all photos'}</button><h2>Bosch oven</h2><p class="muted">Send the heating type, temperature and time of a recipe to the oven.</p><button class="btn second" data-do="oven">Open the oven</button><h2>Nutrition</h2><p class="muted">Calories, protein, carbs and fat per portion, estimated for all recipes at once.</p><button class="btn second" data-do="foods">Nutrition of our recipes</button><h2>Save from the Share button</h2><p class="muted">Send a recipe to this app from Safari, YouTube or another app. Set it up once per iPhone:</p><ol class="how"><li>Open the Shortcuts app and tap + for a new shortcut.</li><li>Add the action Open URLs. In its URL field, paste the address below, and put Shortcut Input straight behind it.</li><li>Tap the i, turn on Show in Share Sheet, and accept only URLs and Safari web pages.</li><li>Name it Save recipe. It then appears when you tap Share on a recipe page.</li></ol><button class="btn second" data-do="copyadd">Copy the address</button><p class="muted">The shortcut opens Safari, so sign in there once.</p><h2>Backup</h2><p class="muted">Saves all recipes, ratings, Dutch names and what is at home in one file. Photos are not included.</p><button class="btn second" data-do="backup">Save a backup</button><h2>Password</h2><form data-form="password"><input type="text" name="username" autocomplete="username" hidden><label>New password<input name="password" type="password" autocomplete="new-password" minlength="10" required></label><button class="btn second">Change password</button></form><button class="btn plain" data-do="signout">Sign out</button>`}</main>${tabs('settings')}</div>`; }
  };

  const UNITS = ['', 'g', 'kg', 'ml', 'cl', 'dl', 'l', 'tsp', 'tbsp', 'cup', 'pinch', 'handful', 'slice', 'can', 'jar', 'pack', 'bunch', 'oz', 'lb', 'mg'];
  const shots = new Map(); let shotNo = 0; // photo belonging to each step row while editing
  function stepPic(k) { const s = shots.get(k), src = s.preview || db.photos[s.photo]; return `${src ? `<img alt="Step photo" src="${esc(src)}">` : ''}<label class="link file">${icon('photo')}${src ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" data-shot="${k}"></label>${src ? `<button type="button" class="link" data-do="noshot" aria-label="Remove photo">Remove</button>` : ''}`; }
  function stepHtml(s) { const k = String(++shotNo); shots.set(k, { photo: s.photo, file: s.file, preview: s.preview, ...window.Extras.clip(s) }); return `<div class="sr" data-k="${k}"><textarea aria-label="Step text" rows="2">${esc(s.text)}</textarea><button type="button" class="icon" data-do="unstep" aria-label="Remove step">${icon('close')}</button><div class="sp">${stepPic(k)}</div></div>`; }
  function gist(i) { return `<span><b>${esc(i.en || i.nl || 'New ingredient')}${i.note ? ', ' + esc(i.note) : ''}</b>${i.en && i.nl ? `<small lang="nl">${esc(i.nl)}</small>` : i.en || i.nl ? `<small class="need">${i.en ? 'Dutch' : 'English'} name missing</small>` : ''}</span><span class="amt">${esc([i.amount, i.unit].filter(Boolean).join(' '))}</span><span class="chev">${icon('down')}</span>`; }
  const rowHtml = (i, open) => 'head' in i
    ? `<details class="ir" data-row="head" ${open === true ? 'open' : ''}><summary><h3>${esc(i.head || 'New heading')}</h3><span></span><span class="chev">${icon('down')}</span></summary><div class="in"><span hidden></span><span hidden></span><label>Heading<input data-f="head" value="${esc(i.head)}" placeholder="For the sauce"></label><button type="button" class="btn plain" data-do="unrow">Remove heading</button></div></details>`
    : `<details class="ir" data-row="ing" ${open === true || (!i.en && !i.nl) ? 'open' : ''}><summary>${gist(i)}</summary><div class="in"><label>Amount<input data-f="amount" value="${esc(i.amount)}"></label><label>Unit<select data-f="unit">${UNITS.map(u => `<option value="${u}" ${u === (i.unit || '') ? 'selected' : ''}>${u || 'none'}</option>`).join('')}</select></label><label>English name<input data-f="en" value="${esc(i.en)}" autocapitalize="sentences"></label><label>Dutch name<input lang="nl" data-f="nl" value="${esc(i.nl)}" ${i.nl && T.norm(T.toDutch(i.en)) === T.norm(i.nl) ? 'data-auto="1"' : ''}></label><label>Preparation<input data-f="note" value="${esc(i.note)}" placeholder="chopped"></label><button type="button" class="btn plain" data-do="unrow">Remove ingredient</button></div></details>`;

  function render(move) { root.dataset.move = move || ''; root.innerHTML = views[top().v](top()); if (top().v === 'home') { if (ui.sort === 'home' && !stocked()) ui.sort = 'name'; $('#sort').value = ui.sort; list(); } if (top().v === 'edit') checkNames(); if (top().v === 'pantry') items(); }

  // The photo and the name open the recipe; category and cuisine are links of their own.
  function card(r) {
    const s = score(r.id), miss = stocked() && (ui.sort === 'home' || ui.f.miss) && sayMiss(r), n = r.ingredients.filter(i => !i.head).length;
    const tag = (k, v) => v ? `<button class="go" data-do="jump" data-k="${k}" data-v="${esc(v)}" aria-label="Show all: ${esc(v)}">${esc(v)}</button>` : '';
    return `<article class="rc"><button class="open" data-do="open" data-id="${esc(r.id)}"><span class="pic">${picture(r)}${faces(r)}</span><b>${esc(r.title)}</b></button><div class="facts">${tag('cat', r.category)}${tag('cuisine', r.cuisine)}${s ? `<span>${tiny}<strong>${s.toFixed(1)}</strong></span>` : ''}${miss ? `<span class="miss">${miss}</span>` : ''}${r.minutes ? `<span>${time(r.minutes)}</span>` : ''}${ui.sort === 'few' && n ? `<span>${n} ingredients</span>` : ''}</div></article>`;
  }
  function recommend(show) {
    const box = $('#picks'); if (!show || db.recipes.length < 12) { box.innerHTML = ''; return; }
    if (box.firstChild) return;
    const rows = window.Season.picks(db.recipes, new Date(), { score: r => score(r.id), photo: r => !!db.photos[r.photo_path], lacks: stocked() ? r => lacks(r).length : null, recent: F.recent, frozen: F.frozen().length ? r => F.frozenIn(r).length : null, uses: r => [...usage().of.get(r.id).values()].map(m => m.en) });
    box.innerHTML = rows.map(x => `<section class="rail"><div class="row"><h2>${esc(x.title)}</h2><div class="arrows"><button class="icon" data-do="slide" data-d="-1" aria-label="Back in ${esc(x.title)}" disabled>${icon('back')}</button><button class="icon next" data-do="slide" data-d="1" aria-label="More in ${esc(x.title)}">${icon('back')}</button></div></div>${x.why ? `<p class="muted">${esc(x.why)}</p>` : ''}<div class="track" tabindex="0" role="group" aria-label="${esc(x.title)}">${x.recipes.map(card).join('')}</div></section>`).join('') + '<h2 class="all">All recipes</h2>';
    $$('.track', box).forEach(t => { const set = () => { const [a, b] = $$('.arrows button', t.closest('.rail')), end = t.scrollWidth - t.clientWidth; a.disabled = t.scrollLeft < 8; b.disabled = t.scrollLeft > end - 8; a.parentNode.hidden = end < 8; }; t.addEventListener('scroll', set, { passive: true }); set(); });
  }
  // "Cook with": one photo per main ingredient. Tap more than one to combine them.
  function cookWith() {
    const box = $('#with'), x = $('.with', box) ? $('.with', box).scrollLeft : 0, base = found({ ...ui.f, main: [] }), on = ui.f.main, day = Math.floor(Date.now() / 6048e5);
    const xs = K.MAINS.map(m => { const all = base.filter(r => mainsOf(r).includes(m[0])); return { k: m[0], l: m[1], n: on.length && !on.includes(m[0]) ? all.filter(r => on.every(k => mainsOf(r).includes(k))).length : all.length, pic: db.recipes.filter(r => r.category !== 'Ideas' && db.photos[r.photo_path] && mainsOf(r).includes(m[0])).map(r => [r, (m[3].test(r.title) ? 4 : 0) + (r.category === 'Main' ? 2 : 0) - mainsOf(r).length + (r.id.length * 7 + day) % 3 / 3]).sort((a, b) => b[1] - a[1])[0] }; }).filter(m => m.n || on.includes(m.k));
    if (db.recipes.length < 12 || xs.length < 3 && !on.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<h2 class="hid">Main ingredient</h2><div class="with${ui.allMains ? '' : ' few'}" role="group" aria-label="Main ingredient">${xs.map(m => `<button data-do="main" data-k="${m.k}" aria-pressed="${on.includes(m.k)}"><span class="pic">${m.pic ? `<img alt="" loading="lazy" src="${esc(db.photos[m.pic[0].photo_path])}">` : window.Icons.dish({ title: m.l }).svg}</span>${esc(m.l)}<small>${m.n}</small></button>`).join('')}</div>${xs.length > 8 ? `<button class="link more" data-do="allmains" aria-expanded="${!!ui.allMains}">${ui.allMains ? 'Show fewer' : `Show all ${xs.length} ingredients`}</button>` : ''}`;
    $('.with', box).scrollLeft = x;
  }
  const mainName = k => (K.MAINS.find(m => m[0] === k) || [k, k])[1];
  const nameOf = k => { const u = usage().by.get(k); return u ? u.item.en : k; };
  // The covers: recipes with a good photo that fit the time of day, others every day. They slide by until you touch them.
  const notLead = () => { try { return JSON.parse(localStorage.getItem('notlead') || '[]'); } catch (e) { return []; } };
  let sliding = 0;
  async function lead(show) {
    const Z = window.Season, now = new Date(), box = $('#lead'), day = Math.floor(now / 864e5), off = notLead(), all = show ? db.recipes.filter(r => db.photos[r.photo_path] && r.category !== 'Ideas' && !off.includes(r.id)) : [];
    const turn = r => { let h = day; for (const c of String(r.id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return Math.imul(h ^ h >>> 15, 2246822507) >>> 0; }, mix = l => l.sort((a, b) => turn(a) - turn(b));
    const tonight = (db.meals || []).filter(m => m.day === K.iso(now) && m.recipe_id).map(m => all.find(r => r.id === m.recipe_id)).filter(Boolean);
    const xs = [...new Set([...tonight, ...mix(all.filter(r => Z.fits(r, now))), ...mix(all.filter(r => !Z.fits(r, now)))])];
    const front = $('.front'); if (!xs.length) { clearInterval(sliding); box.innerHTML = ''; front.classList.remove('led'); return; }
    if (box.firstChild || box.dataset.busy) return; box.dataset.busy = 1;
    // The size of the original decides, because a small photo stays soft on a whole screen.
    const fine = r => new Promise(ok => { const im = new Image(), t = setTimeout(ok, 6000, false); im.onload = () => { clearTimeout(t); ok(im.naturalWidth >= 460 && im.naturalHeight >= 440); }; im.onerror = () => { clearTimeout(t); ok(false); }; im.src = (window.Photos.first || {})[r.photo_path] || db.photos[r.photo_path]; });
    const got = []; for (let k = 0; k < Math.min(xs.length, 40) && got.length < 4 && box.isConnected; k += 5) { const part = xs.slice(k, k + 5), good = await Promise.all(part.map(fine)); part.forEach((r, i) => { if (good[i] && got.length < 4) got.push(r); }); }
    delete box.dataset.busy; if (!box.isConnected || box.firstChild || !got.length || ui.q || active(ui.f) || ui.f.cat || ui.owner !== 'all') return;
    front.classList.add('led');
    box.innerHTML = `<div class="reel" tabindex="0" role="group" aria-label="Dishes for today">${got.map(r => `<div class="cov"><img alt="" src="${esc(db.photos[r.photo_path])}"><span class="shade"></span><div class="said"><small>${tonight.includes(r) ? 'On the plan for today' : Z.fits(r, now) ? Z.MEALS[Z.meal(now)][1] : esc([r.cuisine, r.category].filter(Boolean).join(', '))}${r.minutes ? ', ' + time(r.minutes) : ''}</small><h2>${esc(r.title)}</h2><button class="white" data-do="open" data-id="${esc(r.id)}">Cook this</button></div></div>`).join('')}</div><div class="dots">${got.map((r, i) => `<button data-n="${i}" aria-label="Show ${esc(r.title)}"><i></i></button>`).join('')}</div><button class="other" data-do="unlead">Not this one</button>`;
    const reel = $('.reel', box), cs = $$('.cov', box), dots = $$('.dots button', box), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let at = 0, held = false;
    const show1 = i => { at = i; box.dataset.id = got[i].id; cs.forEach((c, k) => c.classList.toggle('on', k === i)); dots.forEach((d, k) => k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')); }, to = i => reel.scrollTo({ left: i * reel.clientWidth, behavior: still ? 'auto' : 'smooth' }); show1(0);
    reel.addEventListener('scroll', () => { const i = Math.round(reel.scrollLeft / Math.max(1, reel.clientWidth)); if (i !== at && cs[i]) show1(i); }, { passive: true });
    for (const n of ['pointerdown', 'touchstart', 'wheel']) reel.addEventListener(n, () => { held = true; }, { passive: true }); dots.forEach((d, i) => { d.onclick = () => { held = true; to(i); }; });
    clearInterval(sliding); if (!still && cs.length > 1) sliding = setInterval(() => { if (!reel.isConnected) return clearInterval(sliding); if (!held && !document.hidden && scrollY < 200 && !document.querySelector('family-apps')) to((at + 1) % cs.length); }, 6500);
  }
  function week(show) {
    const box = $('#week'), today = K.iso(new Date()), xs = show ? (db.meals || []).filter(m => m.day >= today && m.recipe_id).sort((a, b) => a.day < b.day ? -1 : 1).slice(0, 8).map(m => [m, db.recipes.find(r => r.id === m.recipe_id)]).filter(x => x[1]) : [];
    const name = d => { const n = Math.round((new Date(d + 'T12:00') - new Date(today + 'T12:00')) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long' }); };
    box.innerHTML = xs.length ? `<div class="row"><h2>This week</h2><button class="link" data-do="week">Plan</button></div><div class="track">${xs.map(([m, r]) => `<button class="plan" data-do="open" data-id="${esc(r.id)}"><span class="pic">${picture(r)}</span><small>${name(m.day)}</small><b>${esc(r.title)}</b></button>`).join('')}</div>` : '';
  }
  function list() {
    const q = T.norm(ui.q), n = active(ui.f), title = r => T.norm(r.title).includes(q) ? 0 : 1, gap = r => usage().of.get(r.id).size ? lacks(r).length : 1e6;
    const place = r => { const i = CATS.indexOf(r.category); return i < 0 ? 99 : i; }, size = r => r.ingredients.filter(i => !i.head).length || 999, luck = r => { let h = ui.luck; for (const c of String(r.id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
    const rs = found().sort((a, b) => (q ? title(a) - title(b) : 0) || (ui.sort === 'cat' ? place(a) - place(b) : ui.sort === 'few' ? size(a) - size(b) : ui.sort === 'luck' ? luck(a) - luck(b) : ui.sort === 'rating' ? score(b.id) - score(a.id) : ui.sort === 'home' ? gap(a) - gap(b) : ui.sort === 'time' ? (a.minutes || 1e6) - (b.minutes || 1e6) : ui.sort === 'new' ? String(b.created_at || '').localeCompare(String(a.created_at || '')) : 0) || a.title.localeCompare(b.title));
    $('#count').textContent = rs.length + (rs.length === 1 ? ' recipe' : ' recipes');
    $('#fn').hidden = !n; $('#fn').textContent = n; $('.sift').setAttribute('aria-label', n ? 'Filters, ' + n + ' active' : 'Filters');
    const cs = count(r => r.category);
    $('#cats').innerHTML = cs.size > 1 ? ['', ...CATS.filter(c => cs.has(c)), ...[...cs.keys()].filter(c => !CATS.includes(c))].map(c => `<button data-do="cat" data-v="${esc(c)}" aria-pressed="${ui.f.cat === c}">${esc(c || 'Everything')}</button>`).join('') : '';
    const f = ui.f, ps = [f.cuisine && ['cuisine', f.cuisine], f.tag && ['tag', f.tag], ...f.main.map(k => ['main', mainName(k), k]), f.max && ['max', 'Up to ' + time(f.max)], f.min && ['min', f.min + ' stars or more'], f.extra && ['extra', EXTRA[f.extra][0]], f.miss && ['miss', MISS[f.miss][0]], ...f.has.map(k => ['has', 'With ' + nameOf(k).toLowerCase(), k]), ...f.not.map(k => ['not', 'No ' + nameOf(k).toLowerCase(), k])].filter(Boolean);
    $('#pills').innerHTML = ps.map(([k, l, v]) => `<button data-do="unpill" data-k="${k}" data-v="${esc(v || '')}" aria-label="Remove filter: ${esc(l)}">${esc(l)}${icon('close')}</button>`).join('') + (ps.length > 1 ? '<button class="link" data-do="nofilter">Clear all</button>' : '');
    const calm = !q && !n && !ui.f.cat && ui.owner === 'all'; cookWith(); week(calm); lead(calm && (document.activeElement || {}).id !== 'q'); recommend(calm);
    const head = c => `<h2 class="part">${esc(c || 'No category')}</h2>`; $('#list').className = 'list look-' + ui.look;
    $('#list').innerHTML = rs.map((r, i) => (ui.sort === 'cat' && !q && (!i || rs[i - 1].category !== r.category) ? head(r.category) : '') + card(r)).join('')
      || `<div class="empty"><span class="pic">${window.Icons.dish({ title: '' }).svg}</span><h2>${db.recipes.length ? 'Nothing matches' : 'No recipes yet'}</h2><p>${db.recipes.length ? 'Try another word or fewer filters.' : 'Tap Add to bring in the first one.'}</p>${n || ui.q ? '<button class="btn second" data-do="nofilter">Clear search and filters</button>' : ''}</div>`;
  }
  function items() {
    if (ui.shelf === 'home') return shelfItems();
    const by = usage().by, q = T.norm(ui.iq), all = new Map();
    if (ui.shelf === 'all') for (const m of P.all()) all.set(m.en.toLowerCase(), m);
    for (const [k, u] of by) all.set(k, u.item);
    const xs = [...all].filter(([, m]) => !q || q.split(' ').every(w => hits(T.norm(m.en + ' ' + m.nl + ' ' + (m.names || []).join(' ')), w)));
    const bare = xs.filter(([k]) => !seen(k)), only = ui.state === 'nophoto' && bare.length; if (only) xs.splice(0, xs.length, ...bare);
    $('#items').innerHTML = (bare.length ? `<div class="tags states" role="group" aria-label="Photos"><button data-do="state" data-k="" aria-pressed="${!only}">All</button><button data-do="state" data-k="nophoto" aria-pressed="${!!only}">No photo<small>${bare.length}</small></button></div>` : '') + (P.GROUPS.map(g => { const in_ = xs.filter(([, m]) => m.group === g).sort((a, b) => a[1].en.localeCompare(b[1].en)); return in_.length ? `<section class="grp"><h2>${g}</h2><div>${in_.map(([k, m]) => { const n = by.has(k) ? by.get(k).ids.length : 0; return `<div class="sk it">${picOrAdd(k, m.en)}<button data-do="item" data-k="${esc(k)}"><span><b>${esc(m.en)}</b><small lang="nl">${esc(m.nl || 'Dutch name missing')}</small></span><span class="n">${n ? n + (n === 1 ? ' recipe' : ' recipes') : ''}</span></button></div>`; }).join('')}</div></section>` : ''; }).join('') || '<p>Nothing found. Use Add new to put it on the list.</p>');
  }

  function shelfItems() {
    const q = T.norm(ui.iq), box = $('#items');
    if (!db.stock) { box.innerHTML = '<p>The database needs the update from Claude first (the SQL file in the chat). Your recipes keep working.</p>'; return; }
    if (!db.stock.length) { box.innerHTML = '<p>Nothing here yet. Use Add new, or open a recipe and tap what you have.</p>'; return; }
    const is = (s, k) => k === 'nophoto' ? !seen(itemKey(s.counts) || stockKey(s), stockKey(s)) : k === 'frozen' ? !!s.frozen && s.status !== 'out' : k === 'soon' ? soon(s) : s.status === k, n = k => db.stock.filter(s => is(s, k)).length; if (ui.state && !n(ui.state)) ui.state = '';
    const xs = db.stock.filter(s => (!ui.state || is(s, ui.state)) && (!q || q.split(' ').every(w => hits(T.norm([s.en, s.nl, s.brand].join(' ')), w))));
    box.innerHTML = `<div class="tags states" role="group" aria-label="Status">${['', 'soon', 'frozen', 'low', 'out', 'check', 'nophoto'].filter(k => !k || n(k)).map(k => `<button data-do="state" data-k="${k}" aria-pressed="${ui.state === k}">${k === 'nophoto' ? 'No photo' : k === 'frozen' ? 'Freezer' : k === 'soon' ? 'Use first' : k ? STATUS[k] : 'All'}<small>${k ? n(k) : db.stock.length}</small></button>`).join('')}</div>` +
      (P.GROUPS.map(g => { const in_ = xs.filter(s => (P.GROUPS.includes(s.grp) ? s.grp : 'Other') === g).sort((a, b) => a.en.localeCompare(b.en)); return in_.length ? `<section class="grp"><h2>${g}</h2><div>${in_.map(stockRow).join('')}</div></section>` : ''; }).join('') || '<p>Nothing found. Use Add new to put it on the list.</p>');
  }

  // ---------- grocery helpers ----------
  function mark(row) { const o = db.groceries.find(x => x.key === row.key); if (o) Object.assign(o, row); else db.groceries.push({ amount: '', wanted: false, hidden: false, ...row }); }
  async function replan(b, d) { const id = b.closest('[data-id]').dataset.id, n = planned(id).servings + d; if (n < 1) await S.planDrop([id]); else await S.planSave(id, Math.min(99, n)); await lists(); again(); const x = $(`.plans [data-id="${CSS.escape(id)}"] [data-do="${d > 0 ? 'pmore' : 'pless'}"]`); if (x) x.focus({ preventScroll: true }); }
  function sheet(html, onTap) {
    const d = document.createElement('dialog'); d.innerHTML = html;
    d.addEventListener('click', e => { if (e.target === d) return d.close(); const b = e.target.closest('button'); if (b) onTap(b, d); });
    d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
  }
  function ahQty(b, d) { const k = b.closest('[data-k]').dataset.k, y = scrollY; ui.qty[k] = Math.max(0, Math.min(99, qtyOf({ key: k }) + d)); again(); scrollTo(0, y); const x = $(`.ah[data-k="${CSS.escape(k)}"] [data-do="${d > 0 ? 'amore' : 'aless'}"]`); if (x) x.focus({ preventScroll: true }); }
  function ahPick(o) {
    const a = ahOf(o), nl = o.nl || o.en;
    sheet(`<h2>${esc(o.en || o.nl)}</h2>${a ? `<p>Now: <a href="https://www.ah.nl/producten/product/wi${a.product_id}" target="_blank" rel="noopener noreferrer">${esc(a.name || 'Product ' + a.product_id)}</a></p>` : ''}<ol class="how"><li>Find the product and copy its link (Share, then Copy).</li><li>Come back here and paste it.</li></ol><a class="btn second" href="https://www.ah.nl/zoeken?query=${encodeURIComponent(nl)}" target="_blank" rel="noopener noreferrer">Find ${esc(nl)} at ah.nl</a><label>Link of the product<input id="ahlink" autocomplete="off" placeholder="https://www.ah.nl/producten/…"></label><p class="err" role="alert"></p><button class="btn" data-a="save">Save</button>${a ? '<button class="btn plain" data-a="drop">Forget this product</button>' : '<button class="btn plain" data-a="">Cancel</button>'}`, async (b, d) => {
      const act = b.dataset.a; if (act === undefined) return;
      const p = act === 'save' && window.Groceries.product($('#ahlink', d).value);
      if (act === 'save' && !p) { $('.err', d).textContent = 'This link has no product number. It should contain wi and a number, such as wi1524.'; return; }
      d.close(); if (!act) return;
      try { if (p) await S.ahSave({ key: o.key, product_id: p.id, name: p.name.slice(0, 120) }); else await S.ahDrop(o.key); await lists(); again(); toast(p ? 'Saved for ' + (o.en || o.nl) : 'Removed'); } catch (e) { fail(e); }
    });
  }
  function grocMenu(o) {
    const act = async f => { try { await f(); await lists(); again(); } catch (e) { fail(e); } };
    sheet(`<h2>${esc(o.en || o.nl)}</h2>${o.lines.length ? `<ul class="from">${o.lines.map(l => `<li>${esc(l.text)}<small>${esc(l.title)}</small></li>`).join('')}</ul>` : ''}${Foods.instead(o.key).length ? `<p><b>Or buy instead:</b> ${Foods.instead(o.key).slice(0, 4).map(x => esc(x.en.toLowerCase() + (x.note ? ' (' + x.note + ')' : ''))).join(', ')}.</p>` : ''}<a class="btn second" href="https://www.ah.nl/zoeken?query=${encodeURIComponent(o.nl || o.en)}" target="_blank" rel="noopener noreferrer">Find at Albert Heijn</a>${shopsOf(o.key).length ? `<ul class="shoplist">${shopRows(o.key)}</ul>` : ''}${db.foods ? snap(packOf(o) || o.key, o.en || o.nl, false, seen(o.key, packOf(o)) ? 'Use my own photo' : 'Add a photo') : ''}${o.known ? '<button class="btn second" data-a="have">We have this at home</button>' : ''}${db.usuals ? `<button class="btn second" data-a="usual">${db.usuals.some(u => u.key === o.key) ? 'Remove from our usuals' : 'Add to our usuals'}</button>` : ''}<button class="btn second" data-a="hide">Not this time</button><button class="btn plain" data-a="">Close</button>`, (b, d) => {
      d.close(); const a = b.dataset.a;
      if (a === 'have') act(async () => { const old = db.stock.find(s => s.id === o.stock) || db.stock.find(s => itemKey(s.counts) === o.key); await S.stockSave(old ? { id: old.id, status: 'in' } : { en: o.en, nl: o.nl, grp: P.GROUPS.includes(o.grp) ? o.grp : 'Other', status: 'in', counts: o.key }); await S.groceriesDrop([o.key]); });
      if (a === 'usual') { const has = db.usuals.some(u => u.key === o.key); act(async () => { if (has) await S.usualDrop(o.key); else await S.usualSave([{ ...setRow(o, {}), en: o.en || o.nl, times: 1 }]); toast((o.en || o.nl) + (has ? ' removed from' : ' added to') + ' our usuals'); }); }
      if (a === 'hide') act(() => o.manual ? S.groceriesDrop([o.key]) : S.groceriesSave([setRow(o, { hidden: true, wanted: false, done: false, amount: '' })]));
    });
  }
  // After cooking: what is finished goes back on the grocery list.
  function usedUp(r) {
    const xs = stocked() ? [...usage().of.get(r.id)].map(([k, m]) => [m, atHome().get(k)]).filter(x => x[1]).map(([, a]) => a.s) : [], seen = [...new Map(xs.map(s => [s.id, s])).values()];
    sheet(`<h2>Enjoy your meal</h2>${db.diary ? '<label>To remember for next time<textarea id="fnote" rows="2" maxlength="2000" placeholder="Less salt, or double the sauce"></textarea></label>' : ''}${seen.length ? `<p>Did you finish anything? It goes on the grocery list.</p><div class="tags">${seen.map(s => `<button data-s="${esc(s.id)}" aria-pressed="false">${esc(s.en)}</button>`).join('')}</div>` : ''}<button class="btn" data-a="save">Done</button>`, async (b, d) => {
      if (b.dataset.s) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); return; }
      const ids = $$('[aria-pressed=true]', d).map(x => x.dataset.s), note = db.diary ? $('#fnote', d).value.trim() : ''; d.close();
      try { for (const id of ids) await S.stockSave({ id, status: 'out' }); if (planned(r.id)) await S.planDrop([r.id]); if (db.diary) await S.diarySave({ recipe_id: r.id, made_on: K.iso(new Date()), note }); await lists(); again(); toast([db.diary && 'Saved in the diary', ids.length && ids.length + (ids.length === 1 ? ' item' : ' items') + ' added to the grocery list'].filter(Boolean).join(', ') || 'Enjoy your meal'); } catch (e) { fail(e); }
    });
  }

  // ---------- the filter sheet ----------
  function filters() {
    const f = JSON.parse(JSON.stringify(ui.f)), d = document.createElement('dialog'); d.className = 'filters';
    const opts = (k, xs) => `<div class="tags" role="group">${xs.map(([v, l, n]) => `<button type="button" data-k="${k}" data-v="${esc(v)}" aria-pressed="${k === 'main' ? f.main.includes(v) : String(f[k]) === String(v)}">${esc(l)}${n ? `<small>${n}</small>` : ''}</button>`).join('')}</div>`;
    const tally = (get, order) => [...count(get)].sort((a, b) => order ? a[0].localeCompare(b[0]) : b[1] - a[1] || a[0].localeCompare(b[0])).map(([v, n]) => [v, v, n]);
    const names = [...usage().by].map(([k, u]) => [k, u.item]).sort((a, b) => a[1].en.localeCompare(b[1].en));
    const chosen = () => ['has', 'not'].map(k => f[k].map(v => `<button type="button" data-out="${k}" data-v="${esc(v)}" class="${k}">${k === 'has' ? 'With ' : 'Without '}${esc(nameOf(v))}${icon('close')}</button>`).join('')).join('');
    const sec = (t, h) => h.includes('<button') ? `<section><h3>${t}</h3>${h}</section>` : '';
    const draw = () => {
      const y = $('.body', d) ? $('.body', d).scrollTop : 0, n = found(f).length;
      d.innerHTML = `<header><h2>Filters</h2><button type="button" class="link" data-clear>Clear all</button><button type="button" class="icon" data-close aria-label="Close">${icon('close')}</button></header><div class="body">
        <section><h3>Ingredients</h3><div class="pills">${chosen()}</div><div class="two"><label>Must have<input data-sug="used" data-ing="has" placeholder="Chicken" autocomplete="off"></label><label>Without<input data-sug="used" data-ing="not" placeholder="Nuts" autocomplete="off"></label></div></section>
        ${stocked() ? sec('What we can cook', opts('miss', Object.entries(MISS).map(([k, x]) => [k, x[0], db.recipes.filter(r => passes(r, { ...noFilter(), miss: k })).length]))) : ''}${sec('Main ingredient', opts('main', K.MAINS.map(m => [m[0], m[1], db.recipes.filter(r => mainsOf(r).includes(m[0])).length]).filter(m => m[2])))}${sec('Category', opts('cat', tally(r => r.category)))}${sec('Time', opts('max', [15, 30, 45, 60, 120].map(m => [m, 'Up to ' + time(m)])))}${sec('Cuisine', opts('cuisine', tally(r => r.cuisine, 1)))}${sec('Rating', opts('min', [[3, '3 or more'], [4, '4 or more'], [5, '5 stars']]))}${sec('Tags', opts('tag', tally(r => r.tags)))}${sec('More', opts('extra', Object.entries(EXTRA).map(([k, x]) => [k, x[0], db.recipes.filter(x[1]).length])))}</div>
        <footer><button type="button" class="btn" data-show>${n ? 'Show ' + n + (n === 1 ? ' recipe' : ' recipes') : 'No recipes match'}</button></footer>`;
      $('.body', d).scrollTop = y;
    };
    d.addEventListener('click', e => {
      if (e.target === d) return d.close();
      const b = e.target.closest('button'); if (!b) return;
      if ('close' in b.dataset) return d.close();
      if ('show' in b.dataset) { ui.f = f; d.close(); return; }
      if ('clear' in b.dataset) { Object.assign(f, noFilter()); return draw(); }
      if (b.dataset.out) { f[b.dataset.out] = f[b.dataset.out].filter(x => x !== b.dataset.v); return draw(); }
      const { k, v } = b.dataset, num = k === 'max' || k === 'min'; if (k === 'main') f.main = f.main.includes(v) ? f.main.filter(x => x !== v) : [...f.main, v]; else f[k] = String(f[k]) === v ? (num ? 0 : '') : num ? +v : v; draw(); const again_ = $(`[data-k="${k}"][data-v="${CSS.escape(v)}"]`, d); if (again_) again_.focus();
    });
    const add = x => { const m = x.value.trim() && P.find(x.value); if (!x.value.trim()) return; const k = m ? m.en.toLowerCase() : T.norm(x.value); if (!usage().by.has(k)) { x.setCustomValidity('Not used in any recipe'); x.reportValidity(); return; } const w = x.dataset.ing; f.has = f.has.filter(v => v !== k); f.not = f.not.filter(v => v !== k); f[w].push(k); draw(); };
    d.addEventListener('input', e => { const x = e.target; if (!x.dataset.ing) return; x.setCustomValidity(''); if (names.some(([, m]) => m.en === x.value || m.nl === x.value) && (!e.inputType || e.inputType === 'insertReplacementText')) add(x); });
    d.addEventListener('change', e => { if (e.target.dataset.ing) add(e.target); });
    d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.ing) { e.preventDefault(); add(e.target); } });
    d.addEventListener('close', () => { d.remove(); if (top().v === 'home') { list(); scrollTo(0, 0); } });
    draw(); document.body.append(d); d.showModal();
  }

  // ---------- importing a prepared file ----------
  async function openPack(file) {
    let j; try { j = JSON.parse(await file.text()); } catch (e) { throw new Error('This file could not be read. Choose the .json recipe file.'); }
    if (j.format !== 'family-recipes' || !Array.isArray(j.recipes)) throw new Error('This is not a recipe file from Claude.');
    const str = (x, n) => String(x == null ? '' : x).slice(0, n), num = (x, m) => Number.isInteger(x) && x > 0 && x <= m ? x : null;
    const recipes = j.recipes.filter(r => r && str(r.title, 200).trim()).map(r => { const yt = r.video_url && Web.youtube(r.video_url); return {
      title: str(r.title, 200).trim(), category: str(r.category, 40), cuisine: str(r.cuisine, 40), tags: (r.tags || []).map(t => str(t, 40)).slice(0, 20), servings: num(r.servings, 99), minutes: num(r.minutes, 6000),
      ingredients: (r.ingredients || []).map(i => 'head' in i ? { head: str(i.head, 200) } : { amount: str(i.amount, 40), unit: str(i.unit, 20), en: str(i.en, 200), nl: str(i.nl, 200), note: str(i.note, 400) }),
      steps: (r.steps || []).map(s => ({ text: str(s.text, 5000), pic: s.pic, ...window.Extras.clip(s) })), notes: str(r.notes, 20000), source: 'onenote', source_url: safeUrl(str(r.source_url, 2000)), video_url: yt ? 'https://youtu.be/' + yt.id : '', onenote_id: str(r.import_id, 200) || null, pic: r.pic }; });
    const have = new Set(db.recipes.map(r => r.onenote_id).filter(Boolean));
    const old = (Array.isArray(j.replaces) ? j.replaces : []).map(x => ({ r: db.recipes.find(r => r.onenote_id && r.onenote_id === x.id), by: x.by || [] })).filter(x => x.r && x.by.length);
    // Better cuisine names for recipes that are already here. What you changed yourself stays.
    const kin = Object.entries(j.cuisines || {}).map(([id, [from, to]]) => ({ r: db.recipes.find(r => r.onenote_id === id), from, to: str(to, 40) })).filter(x => x.r && x.r.cuisine === x.from && x.to && x.to !== x.from);
    ui.pack = { recipes, kin, sort: kin.length > 0, old, gone: new Set(old.map(x => x.r.id)), photos: j.photos || {}, have, owner: S.me, picked: new Set(recipes.map((r, i) => i).filter(i => !have.has(recipes[i].onenote_id))) };
    render(); scrollTo(0, 0);
  }
  async function unpack() {
    const k = ui.pack, todo = [...k.picked].filter(i => !k.have.has(k.recipes[i].onenote_id)).map(i => k.recipes[i]), all = todo.length, failed = []; let done = 0, why = '';
    if (!all && !k.gone.size && !k.sort) { toast('These recipes are already in the app.'); return; }
    dirty = true; const box = $('.dock');
    const show = () => { box.innerHTML = `<div class="going" role="status"><b>${done} of ${all} imported</b><i><span style="width:${Math.round(done / all * 100)}%"></span></i></div>`; }; show();
    const blob = async name => { const u = k.photos[name]; if (!/^data:image\/(jpeg|png|webp);base64,/.test(u || '')) return null; const b = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' }); };
    const work = async () => { for (let r; (r = todo.shift());) {
      const fresh = [];
      try {
        const up = async n => { const b = n && await blob(n); if (!b) return null; const p = await S.addPhoto(b); fresh.push(p); return p; };
        const { pic, ...rest } = r, steps = [];
        const photo_path = await up(pic);
        for (const s of r.steps) { const photo = await up(s.pic); steps.push(stepOut(s, photo)); }
        await S.save({ ...rest, steps, photo_path, owner_id: k.owner || null }); done++; show();
      } catch (e) { console.error(r.title, e); drop(fresh); failed.push(r.title); why = e.message; if (/update from Claude/.test(why)) todo.length = 0; }
    } };
    await Promise.all([work(), work(), work()]);
    dirty = false; await reload();
    // An old page goes only when every recipe that replaces it is really there.
    const there = new Set(db.recipes.map(r => r.onenote_id)); let gone = 0, kept = 0;
    for (const x of k.old.filter(x => k.gone.has(x.r.id))) { if (!x.by.every(i => there.has(i))) { kept++; continue; } try { await S.remove(x.r.id); drop(photosOf(x.r)); gone++; } catch (e) { console.error(x.r.title, e); kept++; } }
    let sorted = 0; if (k.sort) { const xs = k.kin.filter(x => db.recipes.some(r => r.id === x.r.id)); box.innerHTML = '<div class="going" role="status"><b>Setting the cuisines…</b></div>'; const one = async () => { for (let x; (x = xs.shift());) try { await S.save({ cuisine: x.to }, x.r.id); sorted++; } catch (e) { console.error(x.r.title, e); } }; await Promise.all([one(), one(), one(), one()]); }
    if (gone || sorted) await reload();
    if (failed.length) { ui.pack = null; stack = [{ v: 'home' }]; render(); throw new Error(done + ' imported. ' + (/update from Claude/.test(why) ? why : failed.length + ' did not work: ' + failed.slice(0, 3).join(', ') + '. Import the file again to add only those. (' + why + ')')); }
    ui.pack = null; home(); toast([done && 'Imported ' + done + (done === 1 ? ' recipe' : ' recipes'), gone && 'removed ' + gone + (gone === 1 ? ' old page' : ' old pages'), kept && 'kept ' + kept + ' because not all new recipes were added', sorted && 'set the cuisine of ' + sorted + (sorted === 1 ? ' recipe' : ' recipes')].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()));
  }

  // ---------- editing ----------
  const blank = () => ({ title: '', owner_id: S.me, category: '', cuisine: '', tags: [], servings: null, minutes: null, ingredients: [], steps: [], notes: '', source: 'typed', source_url: '', video_url: '', photo_path: null });
  function openDraft(d) { draft = d; dirty = false; if (top().v === 'edit') { render(); scrollTo(0, 0); } else go('edit'); }
  function readForm() {
    const f = $('#form'), v = n => f.elements[n].value.trim();
    const rows = $$('[data-row]', f).map(el => { const g = k => $(`[data-f="${k}"]`, el).value.trim(); return el.dataset.row === 'head' ? { head: g('head') } : { amount: g('amount'), unit: g('unit'), en: g('en'), nl: g('nl'), note: g('note') }; }).filter(i => i.head || i.en || i.nl);
    return { title: v('title'), owner_id: v('owner') || null, category: v('category'), cuisine: v('cuisine'), tags: [...new Set(v('tags').split(',').map(t => t.trim().slice(0, 40)).filter(Boolean))].slice(0, 20), servings: +v('servings') > 0 ? Math.min(99, Math.max(1, Math.round(+v('servings')))) : null, minutes: +v('minutes') > 0 ? Math.min(6000, Math.round(+v('minutes'))) : null, ingredients: rows, steps: $$('.sr', f).map(el => ({ text: $('textarea', el).value.trim(), ...shots.get(el.dataset.k) })).filter(s => s.text || s.photo || s.file), notes: v('notes'), source_url: v('source_url'), video_url: v('video_url') };
  }
  const field = (row, k) => $(`[data-f="${k}"]`, row);
  function checkNames() { $$('.ir[data-row="ing"]').forEach(row => { const en = field(row, 'en'), nl = field(row, 'nl'); en.classList.toggle('miss', !en.value && !!nl.value); nl.classList.toggle('miss', !nl.value && !!en.value); }); }
  function retitle(row) {
    if (row.dataset.row === 'head') { $('h3', row).textContent = field(row, 'head').value || 'New heading'; return; }
    $('summary', row).innerHTML = gist(Object.fromEntries(['amount', 'unit', 'en', 'nl', 'note'].map(k => [k, field(row, k).value.trim()])));
  }
  root.addEventListener('focusout', e => { if (e.target.id === 'q' && !ui.q) setTimeout(() => { if (top().v === 'home' && $('#lead') && !$('#lead').firstChild) list(); }, 250); });
  root.addEventListener('input', e => {
    const x = e.target;
    if (x.id === 'q') { ui.q = x.value; list(); return; }
    if (x.id === 'iq') { ui.iq = x.value; items(); return; }
    if (x.closest('#form')) dirty = true;
    if (x.dataset.f === 'nl') x.dataset.auto = '';
    if (x.dataset.f === 'en') { const nl = field(x.closest('.ir'), 'nl'); if (!nl.value || nl.dataset.auto) { nl.value = T.toDutch(x.value); nl.dataset.auto = nl.value ? '1' : ''; } }
    if (x.dataset.f) { checkNames(); retitle(x.closest('.ir')); }
  });
  // Pasting several lines into a step makes one step per line.
  root.addEventListener('paste', e => {
    const row = e.target.closest && e.target.closest('.sr'); if (!row || e.target.value.trim()) return;
    const lines = (e.clipboardData.getData('text/plain') || '').split(/\r?\n/).map(l => l.replace(/^\s*\d{1,2}[.)]\s+/, '').trim()).filter(Boolean); if (lines.length < 2) return;
    e.preventDefault(); $('textarea', row).value = lines[0]; row.insertAdjacentHTML('afterend', lines.slice(1).map(text => stepHtml({ text })).join('')); dirty = true;
  });
  root.addEventListener('change', e => {
    const x = e.target;
    if (x.dataset.f === 'nl') { const en = field(x.closest('.ir'), 'en'); if (!en.value) { en.value = T.toEnglish(x.value); checkNames(); retitle(x.closest('.ir')); } }
    if (x.id === 'scanvid' && x.files.length) { watchVideo(x.files[0]).catch(fail).finally(() => { x.value = ''; }); return; }
    if (/^scan(pdf)?$/.test(x.id) && x.files.length) { scan([...x.files]).catch(fail).finally(() => { x.value = ''; }); return; }
    if (x.id === 'pack' && x.files[0]) { openPack(x.files[0]).catch(fail); return; }
    if (x.dataset.stat) { const s = db.stock.find(y => y.id === x.dataset.stat), was = s.status, now = x.value; s.status = now; shelf_ = null; items(); S.stockSave({ id: s.id, status: now }).then(() => toast(s.en + ': ' + STATUS[now])).catch(e => { s.status = was; shelf_ = null; if (top().v === 'pantry') items(); fail(e); }); return; }
    if (x.name === 'packowner') { ui.pack.owner = x.value; return; }
    if (x.dataset.bill) { ui.bill.items[+x.dataset.bill].on = x.checked; const n = ui.bill.items.filter(i => i.on).length, b = $('[data-do=billadd]'); b.disabled = !n; b.textContent = n ? 'Add ' + n + (n === 1 ? ' ingredient' : ' ingredients') : 'Nothing ticked'; return; }
    if (x.dataset.receipt) { const f = [...x.files]; x.value = ''; if (f.length) readBill(f).catch(fail); return; }
    if (x.dataset.back) { const f = x.files[0]; x.value = ''; if (f) snapBack(newq[+x.dataset.back], x.dataset.side, f); return; }
    if (x.dataset.packof) { const f = [...x.files]; x.value = ''; if (f.length) { go('newfood'); snapNew(f, x.dataset.packof); newq[newq.length - 1].apart = true; } return; }
    if (x.dataset.new) { const f = [...x.files]; x.value = ''; if (f.length) snapNew(f); return; }
    if (x.id === 'newpic') { takeNew(x).catch(fail); return; }
    if (x.dataset.food) { takeFood(x).catch(fail).finally(() => { x.value = ''; }); return; }
    if (x.dataset.kin) { ui.pack.sort = x.checked; again(); return; }
    if (x.dataset.gone) { ui.pack.gone[x.checked ? 'add' : 'delete'](x.dataset.gone); again(); return; }
    if (x.dataset.pack) { ui.pack.picked[x.checked ? 'add' : 'delete'](+x.dataset.pack); again(); return; }
    if (x.id === 'sort') { ui.sort = x.value; ui.luck = Math.floor(Math.random() * 1e9); kept('sort', x.value); list(); }
    if (x.id === 'section') { ui.section = x.value; ui.pages = null; ui.picked = new Set(); render(); if (x.value) loadPages(); }
    if (x.dataset.page) { ui.picked[x.checked ? 'add' : 'delete'](x.dataset.page); const y = scrollY; render(); scrollTo(0, y); }
    if (x.dataset.shot && x.files[0]) { const s = shots.get(x.dataset.shot); s.file = x.files[0]; s.preview = URL.createObjectURL(s.file); x.closest('.sp').innerHTML = stepPic(x.dataset.shot); dirty = true; return; }
    if (x.id === 'photo' && x.files[0]) { Object.assign(draft, readForm(), { file: x.files[0], preview: URL.createObjectURL(x.files[0]) }); const y = scrollY; render(); scrollTo(0, y); dirty = true; }
  });

  async function saveDraft() {
    const f = $('#form'), v = readForm();
    if (!v.title) { toast('Give the recipe a name first.', true); f.elements.title.focus(); return; }
    if (Web.unsafe(v.source_url)) { v.source_url = ''; toast('The unsafe link was left out.'); }
    if (v.source_url && !safeUrl(v.source_url)) { toast('The link must start with https://', true); f.elements.source_url.focus(); return; }
    const yt = v.video_url && Web.youtube(v.video_url);
    if (v.video_url && !yt) { toast('This is not a YouTube video link.', true); f.elements.video_url.focus(); return; }
    if (yt) v.video_url = 'https://youtu.be/' + yt.id + (yt.start ? '?t=' + yt.start : '');
    const r = { ...draft, ...v }, before = draft.id && db.recipes.find(x => x.id === draft.id);
    const fresh = []; let id;
    try {
      if (draft.file) fresh.push(r.photo_path = await S.addPhoto(draft.file));
      const steps = [];
      for (const s of v.steps) { let photo = s.photo; if (s.file) fresh.push(photo = await S.addPhoto(s.file)); steps.push(stepOut(s, photo)); }
      const vid = x => (Web.youtube(x) || {}).id; if (vid(r.video_url) !== vid(draft.video_url)) for (const s of steps) { delete s.from; delete s.to; } // another video has other times
      r.steps = steps;
      id = await S.save(r, draft.id);
    } catch (e) { drop(fresh); throw e; }
    dirty = false;
    if (before) { const keep = new Set(photosOf(r)); drop(photosOf(before).filter(p => !keep.has(p))); }
    // Remember Dutch names the built-in list did not have, or that were corrected.
    const seen = {}; for (const i of v.ingredients) if (i.en && i.nl && i.en.length < 80 && i.nl.length < 80 && T.norm(T.toDutch(i.en)) !== T.norm(i.nl)) seen[T.norm(i.en)] = { en: T.norm(i.en), nl: i.nl };
    try { await S.learn(Object.values(seen)); } catch (e) { console.error(e); }
    try { await reload(); if (draft.food) await X.keepWeb(id, draft.food); } catch (e) { fail(e); }
    toast('Saved ' + v.title);
    if (ui.queue.length) return nextInQueue();
    if (before) { stack.pop(); render(); scrollTo(0, 0); } else { stack = [{ v: 'home' }, { v: 'recipe', id }]; render(); scrollTo(0, 0); }
  }

  // ---------- OneNote import ----------
  async function loadSections() { try { ui.sections = await ON.sections(); } catch (e) { ui.sections = []; fail(e); } if (top().v === 'onenote') render(); }
  async function loadPages() {
    const n = ++seq, id = ui.section;
    try { const ps = await ON.pages(id); if (n !== seq) return; const have = new Set(db.recipes.map(r => r.onenote_id)); ui.pages = ps; ui.picked = new Set(ps.filter(p => !have.has(p.id)).map(p => p.id)); }
    catch (e) { if (n !== seq) return; ui.pages = []; fail(e); }
    if (top().v === 'onenote') render();
  }
  async function fetchPhotos(d, cover, get) {
    const jobs = [...(cover ? [[d, cover]] : []), ...d.steps.filter(s => s.image).map(s => [s, s.image])];
    const one = async () => { for (let j; (j = jobs.shift());) { try { j[0].file = await get(j[1]); j[0].preview = URL.createObjectURL(j[0].file); } catch (e) { console.error(e); } } };
    await Promise.all([one(), one(), one(), one()]);
    for (const s of d.steps) delete s.image;
  }
  async function nextInQueue(first) {
    if (!first) ui.at++;
    if (ui.at >= ui.queue.length) { const n = ui.queue.length; ui.queue = []; ui.sections = null; ui.pages = null; ui.section = ''; home(); toast(n === 1 ? 'Page checked' : 'All ' + n + ' pages checked'); return; }
    const p = ui.queue[ui.at];
    root.innerHTML = bar('Check ' + (ui.at + 1) + ' of ' + ui.queue.length) + `<main class="page"><p role="status">Reading ${esc(p.title || 'the page')}…</p></main>`;
    const d = blank(); d.source = 'onenote'; d.title = p.title || '';
    const prev = db.recipes.find(r => r.onenote_id === p.id);
    if (!prev) d.onenote_id = p.id;
    const n = ++seq;
    try {
      const page = T.htmlToPage(await ON.content(p.id));
      const r = T.recipe(page.text, p.title || page.title);
      Object.assign(d, { title: r.title, servings: r.servings, minutes: r.minutes, ingredients: r.ingredients, notes: r.notes, source_url: r.source_url.slice(0, 2000), video_url: r.video_url });
      const cover = r.image >= 0 ? page.images[r.image] : null;
      d.steps = r.steps.map(s => ({ text: s.text, image: page.images[s.image] }));
      await fetchPhotos(d, cover, ON.image);
      if (prev) d.warn = 'You already added this page. Saving makes a second copy.';
      else if (!r.ingredients.length && !r.steps.length) d.warn = page.images.length ? 'This page holds a photo without text. Save it as a photo, or type the recipe in.' : 'No recipe text was found on this page.';
      else if (!r.ingredients.length) d.warn = 'No ingredients were found. Check the notes and method below.';
    } catch (e) { fail(e); d.warn = 'This page could not be read. Skip it and try again later.'; }
    if (n !== seq || !ui.queue.length) return;
    openDraft(d);
  }

  async function backup() {
    const data = JSON.stringify({ saved: new Date().toISOString(), members: db.members.map(m => ({ user_id: m.user_id, name: m.name })), recipes: db.recipes, ratings: db.ratings, names: db.names, stock: db.stock || [], plan: db.plan || [], groceries: db.groceries || [], ah_products: db.ah || [], usuals: db.usuals || [], meals: db.meals || [], books: db.books || [], book_recipes: db.inBook || [], diary: db.diary || [], votes: db.votes || [], ingredient_photos: db.foods || [], shop_links: db.shops || [], nutrition: db.nutrition || [] }, null, 1);
    const file = new File([data], 'recipes-backup.json', { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') throw e; } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  // ---------- taps ----------
  const acts = {
    home: () => leave().then(ok => { if (ok) home(); }),
    pantry: () => { if (top().v !== 'pantry') go('pantry'); }, item: b => go('item', { k: b.dataset.k }),
    groceries: () => { if (top().v !== 'groceries') go('groceries'); if (db.groceries) return lists().then(() => { if (top().v === 'groceries') again(); }); },
    plan: async () => { if (!db.plan) throw new Error(NEED_SQL); const r = db.recipes.find(x => x.id === top().id); if (planned(r.id)) { go('groceries'); return; } await S.planSave(r.id, ui.serves[r.id] || r.servings || 1); await lists(); again(); const n = lacks(r).length; toast(n ? n + (n === 1 ? ' item' : ' items') + ' to buy for this recipe' : 'You have everything for this recipe'); },
    pmore: b => replan(b, 1), pless: b => replan(b, -1),
    unplanall: async () => { if (!(await ask('Clear all recipes?', 'They leave the grocery list. The recipes themselves stay.', 'Clear', 'Keep them'))) return; await S.planDrop(db.plan.map(p => p.recipe_id)); await lists(); again(); },
    got: async b => { const o = groceries().items.find(x => x.key === b.dataset.k), row = setRow(o, { done: !o.done }), was = JSON.stringify(db.groceries); mark(row); again(); try { await S.groceriesSave([row]); } catch (e) { db.groceries = JSON.parse(was); again(); throw e; } },
    want: async b => { const o = groceries().have.find(x => x.key === b.dataset.k); await S.groceriesSave([setRow(o, { wanted: true, hidden: false })]); await lists(); again(); toast(o.en + ' added'); },
    usual: async b => { const u = db.usuals.find(x => x.key === b.dataset.k); await S.groceriesSave([{ key: u.key, en: u.en, nl: u.nl, grp: u.grp, wanted: true, done: false, hidden: false }]); await lists(); again(); toast(u.en + ' added'); const n = $('.usual button'); if (n) n.focus({ preventScroll: true }); },
    toah: () => go('ah'), ahpick: b => ahPick(groceries().items.find(x => x.key === b.dataset.k)),
    amore: b => ahQty(b, 1), aless: b => ahQty(b, -1),
    gmore: b => grocMenu(groceries().items.find(x => x.key === b.dataset.k)),
    putaway: async () => {
      const xs = groceries().items.filter(o => o.done), fresh = [];
      for (const o of xs) { const old = db.stock.find(s => s.id === o.stock) || db.stock.find(s => itemKey(s.counts) === o.key); if (old) { if (old.status !== 'in') await S.stockSave({ id: old.id, status: 'in' }); } else if (o.known) await S.stockSave({ en: o.en, nl: o.nl, grp: P.GROUPS.includes(o.grp) ? o.grp : 'Other', status: 'in', counts: o.key }); else if (!o.manual) fresh.push(o); }
      for (const o of fresh) await S.stockSave({ en: o.en, nl: o.nl, grp: 'Other', status: 'in', counts: o.key });
      const now = new Date(), day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
      if (db.usuals) await S.usualSave(xs.map(o => db.usuals.find(u => u.key === o.key)).filter(Boolean).map(({ key, en, nl, grp, times }) => ({ key, en, nl, grp, times: times + 1, last_bought: day })));
      await S.groceriesDrop(db.groceries.filter(r => r.done || r.hidden && !r.wanted).map(r => r.key)); await lists(); again(); scrollTo(0, 0); toast('Put away. Your home list is up to date.');
    },
    share: async () => {
      const text = shareText(groceries().items); if (!text) { toast('There is nothing to buy.'); return; }
      if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      await navigator.clipboard.writeText(text); toast('Copied the list in Dutch');
    },
    addnew: () => { if (!db.stock) return toast('The database needs the update from Claude first.', true); if (!newq.some(e => e.state === 'wait' || e.state === 'fail')) { newq.forEach(e => URL.revokeObjectURL(e.url)); newq.length = 0; } go('newfood'); },
    stockcheck: async () => { if (db.stock) await lists(); const g = P.GROUPS.find(g => (db.stock || []).some(s => grpOf(s) === g && !checkAt().ids.includes(s.id))); ui.checkg = g; go('stockcheck'); },
    cntmore: b => countTo(db.stock.find(s => s.id === b.closest('li').dataset.id), +b.dataset.n, 1), cntless: b => countTo(db.stock.find(s => s.id === b.closest('li').dataset.id), +b.dataset.n, -1),
    cntok: b => { const s = db.stock.find(x => x.id === b.closest('li').dataset.id), c = checkAt(); if (c.ids.includes(s.id)) kept('stockcheck', JSON.stringify({ ...c, ids: c.ids.filter(i => i !== s.id) })); else tick([s.id]); checkShow(s); },
    cntlow: async b => { await saveSlow(); const s = db.stock.find(x => x.id === b.closest('li').dataset.id), status = s.status === 'low' ? 'in' : 'low'; await S.stockSave({ id: s.id, status }); s.status = status; tick([s.id]); checkShow(s); },
    cntall: b => { const xs = db.stock.filter(s => grpOf(s) === b.dataset.g); tick(xs.map(s => s.id)); xs.forEach(checkShow); const d = b.closest('details'), next = [...$$('#check details')].find(x => x.querySelector('li:not(.done)')); d.open = false; if (next) { next.open = true; next.scrollIntoView({ block: 'start' }); } else scrollTo(0, 0); toast(b.dataset.g + ' done'); },
    cntdone: async () => {
      await saveSlow(); const left = db.stock.filter(s => !checkAt().ids.includes(s.id)).length; if (left && !(await ask('Finish now?', left + (left === 1 ? ' item is' : ' items are') + ' not checked yet. You can also carry on later.', 'Finish', 'Carry on'))) return;
      kept('stockchecked', K.iso(new Date())); kept('stockcheck', '{}'); await lists(); const n = db.stock.filter(s => s.status === 'out' || s.status === 'low').length; ui.shelf = 'home'; toast('Stock check done. ' + n + (n === 1 ? ' item is' : ' items are') + ' low or out'); if (stack.length > 1) return back(); go('pantry');
    },
    pack: b => go('pack', { id: top().id, n: +b.dataset.n }),
    packnew: async () => { const s = db.stock.find(x => x.id === top().id), xs = packsOf(s); if (xs.length >= Q.MOST) throw new Error('This ingredient already has ' + Q.MOST + ' packs. Remove one first.'); const n = Q.next(xs); xs.push({ n, brand: '', size: '', date: '', out: false }); await putPacks(s, xs); go('pack', { id: s.id, n }); },
    packout: async () => {
      const s = db.stock.find(x => x.id === top().id), xs = packsOf(s), p = xs.find(y => y.n === top().n); p.out = !p.out; const none = xs.every(y => y.out);
      await putPacks(s, xs, none ? { status: 'out' } : s.status === 'out' ? { status: 'in' } : {}); await reload(); toast(none ? 'That was the last pack. ' + s.en + ' is now out' : p.out ? 'Used up' : 'Back in stock'); return back();
    },
    packdrop: async () => {
      const s = db.stock.find(x => x.id === top().id), n = top().n, k = stockKey(s), xs = packsOf(s), p = xs.find(y => y.n === n); if (!(await ask('Remove this pack?', Q.title(p) + ' and its photos will be removed. ' + s.en + ' stays on the list.', 'Remove', 'Keep it'))) return;
      const ps = ['', ...Q.SIDES].map(d => photoAt(k, n, d)).filter(Boolean); for (const f of ps) await S.foodPhoto(f.key, null); drop(ps.map(f => f.photo_path)); db.foods = db.foods.filter(f => !ps.includes(f)); await putPacks(s, xs.filter(y => y.n !== n)); await reload(); toast('Pack removed'); return back();
    },
    packjoin: async b => { const s = db.stock.find(x => x.id === top().id); await joinPack(s, top().n, +b.dataset.to); await reload(); toast('Put together'); return back(); },
    packread: async b => {
      const s = db.stock.find(x => x.id === top().id), k = stockKey(s), only = +b.dataset.n || 0, got = []; toast('Reading the photos…'); let xs = packsOf(s);
      for (const p of xs.filter(y => !only || y.n === only)) {
        const fs = []; for (const d of ['', ...Q.SIDES]) { const f = photoAt(k, p.n, d), u = f && db.photos[f.photo_path]; if (u) fs.push(await (await fetch(u)).blob()); } if (!fs.length) continue;
        const f = factsOf(await lookAt(...fs)); if (f.brand || f.size || f.date) got.push(p.n); fill(p, f);
      }
      await putPacks(s, xs);
      let joined = 0; if (!only) for (const p of [...xs].reverse()) { // a photo that was kept apart, but is the back of the pack before it
        const to = photoAt(k, p.n) && !Q.SIDES.some(d => photoAt(k, p.n, d)) && p.brand && packsOf(s).find(y => y.n < p.n && y.brand && !y.out === !p.out && photoAt(k, y.n) && Q.SIDES.some(d => !photoAt(k, y.n, d)) && Q.oneThing(y, p)); if (to) { await joinPack(s, p.n, to.n); joined++; }
      }
      await reload(); again(); toast(got.length ? 'Read ' + (got.length === 1 ? 'one pack' : got.length + ' packs') + (joined ? ', and put photos of the same pack together' : '') + '. Please check.' : 'Nothing could be read. Add a photo of the side that shows it.', !got.length);
    },
    newapart: async b => {
      const e = newq[+b.dataset.i], side = extras(e).pop(), m = e.more[side], s = atK(stockKey({ en: e.en })), k = stockKey(s), xs = packsOf(s), n = Q.next(xs), f = factsOf([m.read]);
      await movePhoto(e.key + ' #' + side, Q.key(k, n)); xs.push({ n, ...f, out: false }); await putPacks(s, xs); delete e.more[side]; e.bsay = '';
      newq.push({ file: m.file, url: m.url, more: {}, state: 'done', en: e.en, name: e.en, key: Q.key(k, n), n, read: m.read, path: m.path, facts: packLine({ ...f }), say: 'Now pack ' + n + ' of ' + e.en }); await reload(); drawNew();
    },
    readpack: async b => {
      const k = b.dataset.k, xs = (db.foods || []).filter(x => (x.key === k || x.key.startsWith(k + ' #')) && db.photos[x.photo_path]).slice(0, 6); toast('Reading the photos…');
      const fs = await Promise.all(xs.map(async x => (await fetch(db.photos[x.photo_path])).blob())), t = await saveFacts(k, await lookAt(...fs)); await lists(); again(); toast(t ? 'Found: ' + t : 'No date or pack size could be read. Add a photo of the side that shows it.', !t);
    },
    newdone: () => { ui.shelf = 'home'; ui.iq = ''; ui.state = ''; back(); },
    receipt: () => { ui.bill = null; go('receipt'); }, billadd: () => addBill(),
    newform: () => { clearPic(); if (ui.shelf !== 'home') go('item', { k: '' }); else go('stockitem', { id: '', name: (P.exact(ui.iq) || { en: '' }).en }); },
    newfix: b => { const s = db.stock.find(x => stockKey(x) === stockKey({ en: newq[+b.dataset.i].en })); if (s) go('stockitem', { id: s.id }); else toast('This item is no longer on the list.', true); },
    newagain: b => { const e = newq[+b.dataset.i]; lane = lane.then(() => addOne(e)); return lane; },
    newtype: b => { const e = newq[+b.dataset.i]; clearPic(); ui.newpic = { file: e.file, url: URL.createObjectURL(e.file), say: 'Please type the name.' }; e.state = 'gone'; go('stockitem', { id: '', name: '' }); },
    newundo: async b => { const e = newq[+b.dataset.i], k = stockKey({ en: e.en }), s = db.stock.find(x => stockKey(x) === k); if (s) await S.stockDrop(s.id); if (e.path) { await S.foodPhoto(e.key, null); drop([e.path]); } for (const n of extras(e)) if (e.more[n].path) { await S.foodPhoto(e.key + ' #' + n, null); drop([e.more[n].path]); } e.state = 'gone'; await reload(); drawNew(); toast(e.en + ' removed'); }, stockitem: b => go('stockitem', { id: b.dataset.id }),
    unshop: async b => { const { k, id } = b.dataset; if (id) await S.shopDrop(id); else await S.ahDrop(k); await lists(); again(); toast('Link removed'); },
    swapfill: b => { const f = b.closest('form').elements.swap; f.value = b.dataset.v; f.focus({ preventScroll: true }); toast('Tap Save to keep it'); },
    foodnophoto: async b => { const o = db.foods.find(x => x.key === b.dataset.k); await S.foodPhoto(b.dataset.k, null); if (o) drop([o.photo_path]); await lists(); again(); },
    state: b => { ui.state = b.dataset.k; items(); },
    stockdrop: async () => { const s = db.stock.find(x => x.id === top().id); if (!(await ask('Remove from the list?', s.en + ' will no longer be on the home list.', 'Remove', 'Keep it'))) return; await S.stockDrop(s.id); await reload(); toast('Removed ' + s.en); return back(); },
    gotit: async b => { const k = b.dataset.k, m = usage().by.get(k).item, old = db.stock.find(s => itemKey(s.counts) === k); await S.stockSave(old ? { id: old.id, status: 'in' } : { en: m.en, nl: m.nl || '', grp: P.GROUPS.includes(m.group) ? m.group : 'Other', status: 'in', counts: k }); await reload(); again(); toast(m.en + (old ? ' is in stock again' : ' is now on the home list')); const n = $('.need button'); if (n) n.focus({ preventScroll: true }); },
    shelf: b => { ui.shelf = b.dataset.k; $$('.seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); items(); scrollTo(0, 0); },
    slide: b => { const t = $('.track', b.closest('.rail')); setTimeout(() => t.scrollBy({ left: +b.dataset.d * t.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 0); },
    main: b => { const k = b.dataset.k, on = ui.f.main; ui.f.main = on.includes(k) ? on.filter(x => x !== k) : [...on, k]; list(); const x = $(`.with [data-k="${k}"]`); if (x) x.focus({ preventScroll: true }); },
    filters, cat: b => { ui.f.cat = b.dataset.v; const x = $('#cats').scrollLeft; list(); $('#cats').scrollLeft = x; },
    unpill: b => { const { k, v } = b.dataset; if (k === 'has' || k === 'not' || k === 'main') ui.f[k] = ui.f[k].filter(x => x !== v); else ui.f[k] = k === 'max' || k === 'min' ? 0 : ''; list(); },
    nofilter: () => { ui.f = noFilter(); ui.q = ''; $('#q').value = ''; list(); },
    jump: b => { ui.f = { ...noFilter(), [b.dataset.k]: b.dataset.v }; ui.q = ''; ui.owner = 'all'; home(); },
    packfile: () => { ui.pack = null; go('import'); }, unpack, packall: () => { const k = ui.pack; k.picked = k.picked.size ? new Set() : new Set(k.recipes.map((r, i) => i).filter(i => !k.have.has(k.recipes[i].onenote_id))); again(); },
    fill: async () => { const r = db.recipes.find(x => x.id === top().id); toast('Getting the recipe…'); const page = await S.fetchPage(r.source_url), w = Web.read(page.html, page.url); if (!w) throw new Error('No recipe was found on this page. Open the original page and use Paste text.');
      const d = JSON.parse(JSON.stringify(r)); Object.assign(d, { ingredients: w.ingredients, steps: w.steps, servings: w.servings || d.servings, minutes: w.minutes || d.minutes, video_url: d.video_url || w.video_url, food: w.food }); await fetchPhotos(d, d.photo_path ? null : w.image, S.fetchImage); if (top().v !== 'recipe') return; openDraft(d); dirty = true; },
    tick: b => { const id = top().id, set = ui.ticks[id] = ui.ticks[id] || new Set(), n = +b.dataset.n; set[set.has(n) ? 'delete' : 'add'](n); b.setAttribute('aria-pressed', set.has(n)); },
    cook: () => { ui.step = 0; ui.did = new Set(); go('cook', { id: top().id }); return awake(); },
    next: () => turn(1), prev: () => turn(-1),
    did1: b => { const k = top().id + '.' + ui.step + '.' + b.dataset.n, on = !ui.did.has(k); on ? ui.did.add(k) : ui.did.delete(k); b.setAttribute('aria-pressed', on); $('.cook .nav .on').classList.toggle('ready', $$('.todo button').every(x => x.getAttribute('aria-pressed') === 'true')); },
    tostep: b => { const n = +b.dataset.n; if ($('.steplist')) $('.steplist').remove(); turn(n - ui.step); },
    allsteps: () => { const r = db.recipes.find(x => x.id === top().id), d = document.createElement('div'); d.className = 'steplist'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'All steps');
      d.innerHTML = `<header><button class="link" data-do="closesteps">${icon('back')}Back</button></header><h2>All steps</h2>${r.steps.map((s, i) => { const p = parts(words(s.text)); return `<button data-do="tostep" data-n="${i}" style="--c:${TONES[i % TONES.length]}"${i === ui.step ? ' aria-current="step"' : ''}><b class="foil">${i + 1}</b><span><b>${esc(p.title || p.xs[0])}</b>${p.title && p.xs[0] ? `<small>${esc(p.xs.join(' '))}</small>` : ''}</span></button>`; }).join('')}`; $('.cook').append(d); $('button', d).focus(); },
    allmains: b => { ui.allMains = !ui.allMains; const w = b.previousElementSibling; w.classList.toggle('few', !ui.allMains); b.textContent = ui.allMains ? 'Show fewer' : `Show all ${w.children.length} ingredients`; b.setAttribute('aria-expanded', !!ui.allMains); },
    closesteps: () => { $('.steplist').remove(); $('[data-do=allsteps]').focus(); },
    play: b => { const f = document.createElement('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + b.dataset.v + '?autoplay=1&playsinline=1&rel=0' + (+b.dataset.t ? '&start=' + b.dataset.t : ''); f.title = 'Recipe video'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; b.parentNode.replaceChildren(f); },
    unlead: b => { try { localStorage.setItem('notlead', JSON.stringify([...notLead(), b.closest('#lead').dataset.id].slice(-300))); } catch (e) { /* private browsing: only for now */ } $('#lead').innerHTML = ''; lead(true); },
    look: b => { ui.look = b.dataset.k; kept('look', ui.look); $$('.looks button').forEach(x => x.setAttribute('aria-pressed', x === b)); list(); },
    finder: () => finder(), sites: () => go('sites'), cutsite: b => cutSite(b.dataset.h), cutlink: () => cutLink(), links: () => go('links'), 'links-go': () => linksGo(), 'links-drop': () => linksDrop(), web: () => go('web'), scan: () => go('scan'), done: async () => { const r = db.recipes.find(x => x.id === top().id); await back(); if (db.diary || db.plan && stocked() && lacks(r).length < usage().of.get(r.id).size) usedUp(r); else toast('Enjoy your meal'); },
    timer: b => { startTimer(+b.dataset.m, b.dataset.l); toast('Timer started. You can start another one in the next step.'); },
    back: () => { if (top().v === 'edit' && ui.queue.length) return leave().then(ok => { if (ok) { ui.queue = []; stack.pop(); render(); scrollTo(0, 0); } }); return back(); },
    apps: () => window.FamilyApps.open('recipes'),
    settings: () => { if (top().v !== 'settings') go('settings'); }, add: () => go('add'), paste: () => go('paste'), open: b => go('recipe', { id: b.dataset.id }),
    owner: b => { ui.owner = b.dataset.k; $$('.chips [data-k]').forEach(x => x.setAttribute('aria-pressed', x === b)); list(); },
    less: () => serve(-1), more: () => serve(1),
    rate: async b => { const id = top().id, v = +b.dataset.v, cur = (db.ratings.find(x => x.recipe_id === id && x.user_id === S.me) || {}).stars; const stars = cur === v ? 0 : v; await S.rate(id, stars); db.ratings = db.ratings.filter(x => !(x.recipe_id === id && x.user_id === S.me)); if (stars) db.ratings.push({ recipe_id: id, user_id: S.me, stars }); again(); const x = $(`[data-do="rate"][data-v="${v}"]`); if (x) x.focus({ preventScroll: true }); },
    edit: () => { const r = db.recipes.find(x => x.id === top().id); openDraft(JSON.parse(JSON.stringify(r))); },
    delete: async () => { const r = db.recipes.find(x => x.id === top().id); if (!(await ask('Delete this recipe?', r.title + ' will be gone for both of you. This cannot be undone.', 'Delete', 'Keep it'))) return; await S.remove(r.id); drop(photosOf(r)); await reload(); home(); toast('Deleted ' + r.title); },
    blank: () => { const d = blank(); d.ingredients = [{ amount: '', unit: '', en: '', nl: '', note: '' }]; openDraft(d); },
    row: () => addRow({ amount: '', unit: '', en: '', nl: '', note: '' }), head: () => addRow({ head: '' }),
    addstep: () => { $('#steps').insertAdjacentHTML('beforeend', stepHtml({ text: '' })); $('.sr:last-child textarea').focus(); dirty = true; },
    unstep: b => { const el = b.closest('.sr'); shots.delete(el.dataset.k); el.remove(); dirty = true; },
    noshot: b => { const k = b.closest('.sr').dataset.k; shots.set(k, window.Extras.clip(shots.get(k))); b.closest('.sp').innerHTML = stepPic(k); dirty = true; },
    unrow: b => { b.closest('.ir').remove(); dirty = true; },
    nophoto: () => { Object.assign(draft, readForm(), { file: null, preview: null, photo_path: null }); const y = scrollY; render(); scrollTo(0, y); dirty = true; },
    onenote: () => { go('onenote'); if (!S.demo && ON.ready() && ON.account() && !ui.sections) loadSections(); },
    'ms-in': () => ON.signIn(), 'ms-out': async () => { await ON.signOut(); Object.assign(ui, { sections: null, section: '', pages: null }); ui.picked = new Set(); render(); },
    'pick-all': () => { const have = new Set(db.recipes.map(r => r.onenote_id)); ui.picked = ui.picked.size ? new Set() : new Set(ui.pages.filter(p => !have.has(p.id)).map(p => p.id)); again(); },
    import: () => { ui.queue = ui.pages.filter(p => ui.picked.has(p.id)); ui.at = 0; return nextInQueue(true); },
    skip: async () => { if (await leave()) return nextInQueue(); },
    better: async b => {
      if (ui.hd) { ui.hd.stop = true; return; } const run = ui.hd = { stop: false }, say = t => { const x = $('#hdsay'); if (x) x.textContent = t; }, label = t => { const x = $('[data-do=better]'); if (x) x.textContent = t; };
      const ps = [...new Set([...db.recipes.flatMap(photosOf), ...(db.foods || []).map(f => f.photo_path)].filter(Boolean))]; setTimeout(() => { const x = $('[data-do=better]'); if (x) x.disabled = false; label('Stop'); }, 0); say('Looking which photos need it…');
      S.betterPhotos(ps, (done, all, bad) => say(all ? `${done} of ${all} photos done${bad ? ', ' + bad + ' did not work' : ''}. Keep the app open.` : 'All photos are already improved.'), () => run.stop)
        .then(async ({ done, bad }) => { ui.hd = null; label('Improve all photos'); if (done) { Object.assign(db.photos, await S.photoUrls(ps)); say(`${done - bad} photos are better now.${bad ? ' ' + bad + ' did not work; try again later.' : ''}`); toast('Photos improved'); } }).catch(e => { ui.hd = null; label('Improve all photos'); say('Stopped. Try again when you have a connection.'); fail(e); });
    },
    backup, signout: async () => { await S.signOut(); location.reload(); }
  };
  // Keeps the screen on while cooking, where the phone allows it.
  let lock = null;
  async function awake() {
    try { if (top().v === 'cook' && !document.hidden) lock = await navigator.wakeLock.request('screen'); else if (lock) { await lock.release(); lock = null; } } catch (e) { lock = null; }
  }
  let ticking = null, sound = null, timerNo = 0;
  const timerBox = document.getElementById('timer'), timers = [];
  function startTimer(m, name) {
    try { sound = sound || new (window.AudioContext || window.webkitAudioContext)(); sound.resume(); } catch (e) { sound = null; }
    const same = timers.findIndex(t => t.name === name); if (same >= 0) timers.splice(same, 1); // starting a step again starts its timer again
    timers.push({ id: ++timerNo, name: name || 'Timer', ends: Date.now() + m * 60000 }); drawTimers(); if (!ticking) ticking = setInterval(showTimers, 500);
  }
  function drawTimers() {
    timers.sort((a, b) => a.ends - b.ends); timerBox.hidden = !timers.length; document.body.classList.toggle('timing', !!timers.length);
    timerBox.innerHTML = timers.map(t => `<div data-id="${t.id}"><small>${esc(t.name)}</small><span></span><button class="icon" aria-label="Stop timer: ${esc(t.name)}">${icon('close')}</button></div>`).join(''); showTimers();
  }
  function showTimers() {
    if (!timers.length) { clearInterval(ticking); ticking = null; return; }
    const two = n => String(n).padStart(2, '0');
    for (const t of timers) {
      const s = Math.max(0, Math.ceil((t.ends - Date.now()) / 1000)), h = Math.floor(s / 3600), el = $(`[data-id="${t.id}"]`, timerBox); if (!el) continue;
      $('span', el).textContent = s ? (h ? h + ':' + two(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + two(s % 60) : 'Time is up';
      if (!s && !t.rang) { t.rang = true; el.className = 'end'; ring(); }
    }
  }
  function ring() {
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    if (sound) for (let i = 0; i < 6; i++) { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + i * .5; o.frequency.value = 880; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + .36); }
  }
  timerBox.onclick = e => { const b = e.target.closest('button'); if (!b) return; timers.splice(timers.findIndex(t => t.id === +b.parentNode.dataset.id), 1); drawTimers(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); if (S.me && member(S.me)) F.resumeOven(); } });
  function again() { const y = scrollY; render(); scrollTo(0, y); }
  function serve(d) { const r = db.recipes.find(x => x.id === top().id), now = ui.k[r.id] ? Math.round((r.servings || 1) * ui.k[r.id]) : ui.serves[r.id] || r.servings || 1; delete ui.k[r.id]; ui.serves[r.id] = Math.min(99, Math.max(1, now + d)); again(); const b = $(`[data-do="${d < 0 ? 'less' : 'more'}"]`); if (b) b.focus({ preventScroll: true }); }
  function addRow(i) { $('#rows').insertAdjacentHTML('beforeend', rowHtml(i, true)); const r = $('#rows').lastElementChild; $('input', r).focus(); dirty = true; }
  root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) busy(b, () => acts[b.dataset.do](b)); });

  // ---------- search from any page ----------
  let sought = '';
  function finder() {
    if ($('dialog.seek')) return;
    sheet(`<div class="find"><button class="icon" data-x="close" aria-label="Back">${icon('back')}</button><label class="search">${icon('search')}<input id="sq" type="search" enterkeyhint="search" autocomplete="off" aria-label="Search recipes" placeholder="Dish, ingredient, tag…" value="${esc(sought)}"></label></div><div id="sqr" aria-live="polite"></div>`, (b, d) => {
      if (b.dataset.x === 'close') return d.close(); if (b.dataset.x === 'home') return leave().then(ok => { if (ok) { d.close(); home(); } });
      const id = b.dataset.x; leave().then(ok => { if (!ok) return; d.close(); if (top().v === 'recipe' && top().id === id) return; go('recipe', { id }); });
    });
    const d = [...$$('dialog')].pop(), x = $('#sq'); d.className = 'seek'; d.setAttribute('aria-label', 'Search recipes');
    const show = () => {
      sought = x.value; const q = T.norm(sought).split(' ').filter(Boolean), all = T.norm(sought).trim();
      const xs = q.length ? db.recipes.filter(r => { const h = hayOf(r); return q.every(w => hits(h, w)); }).sort((a, b) => T.norm(b.title).includes(all) - T.norm(a.title).includes(all) || a.title.localeCompare(b.title)) : [];
      $('#sqr').innerHTML = q.length ? `<p class="muted">${xs.length ? xs.length + (xs.length === 1 ? ' recipe' : ' recipes') : 'Nothing matches. Try another word.'}</p>${xs.slice(0, 40).map(r => `<button class="pk" data-x="${esc(r.id)}"><span class="pic" style="--dish:${window.Icons.dish(r).bg}">${picture(r)}</span><span><b>${esc(r.title)}</b><small>${esc([r.category, r.cuisine, time(r.minutes)].filter(Boolean).join(', '))}</small></span></button>`).join('')}${xs.length > 40 ? '<p class="muted">Type more to see the rest.</p>' : ''}` : '<button class="link" data-x="home">See all recipes</button>';
    };
    x.addEventListener('input', show); x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); x.blur(); } }); show(); x.focus(); x.select();
  }

  // ---------- which websites the recipes link to ----------
  const linksIn = r => [...new Set([/^https?:\/\//i.test(r.source_url || '') ? r.source_url : '', ...((r.notes || '').match(/https?:\/\/[^\s<>"]+/g) || [])].filter(u => u && !Web.youtube(u)))];
  function sites() { const m = new Map(); for (const r of db.recipes) for (const u of linksIn(r)) { const h = Web.host(u) || u; if (!m.has(h)) m.set(h, { host: h, why: Web.unsafe(u), rs: new Set() }); m.get(h).rs.add(r); } return [...m.values()].sort((a, b) => !!b.why - !!a.why || a.host.localeCompare(b.host)); }
  // Takes links out of the recipes. The recipe itself always stays.
  async function cutLinks(hit, list) {
    let n = 0; for (const r of list) {
      if (!linksIn(r).some(hit)) continue;
      const notes = (r.notes || '').replace(/https?:\/\/[^\s<>"]+/g, u => hit(u) ? '' : u).replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim(), source_url = hit(r.source_url) ? '' : r.source_url;
      await S.save({ ...r, notes, source_url }, r.id); n++;
    }
    await reload(); again(); return n;
  }
  const several = n => n + (n === 1 ? ' recipe' : ' recipes');
  async function cutSite(h) {
    const bad = !h, x = bad ? sites().filter(y => y.why) : sites().filter(y => y.host === h), rs = [...new Set(x.flatMap(y => [...y.rs]))]; if (!rs.length) return;
    if (!(await ask(bad ? 'Remove the unsafe links?' : 'Remove the links to ' + h + '?', `The link goes out of ${rs.length > 4 ? several(rs.length) : rs.map(r => r.title).join(', ')}. The recipes themselves stay.`, 'Remove', 'Keep them'))) return;
    const hosts = new Set(x.map(y => y.host)), n = await cutLinks(u => !!u && hosts.has(Web.host(u) || u), rs); toast('Link removed from ' + several(n) + '.');
  }
  async function cutLink() { const r = db.recipes.find(x => x.id === top().id), was = r.source_url; if (!(await ask('Remove this link?', 'The link to ' + Web.host(was) + ' goes. The recipe itself stays.', 'Remove', 'Keep it'))) return; await cutLinks(u => u === was, [r]); toast('Link removed.'); }

  // ---------- recipes that are only a link ----------
  const urlsOf = r => [...new Set((r.notes || '').match(/https?:\/\/[^\s<>"]+/g) || [])].filter(u => !Web.youtube(u));
  function linkOnly() { return db.recipes.filter(r => !r.ingredients.length && !r.steps.length && safeUrl(r.source_url) && r.category !== 'Ideas'); }
  function linkIdeas() { return db.recipes.filter(r => r.category === 'Ideas' && !r.ingredients.length && (urlsOf(r).length || safeUrl(r.source_url))); }
  async function linksGo() {
    const rows = [...linkOnly().map(r => ({ id: r.id, title: r.title, url: r.source_url })), ...linkIdeas().flatMap(r => [...new Set([safeUrl(r.source_url), ...urlsOf(r)].filter(Boolean))].map(url => ({ id: r.id, title: r.title, url, idea: true })))];
    const L = ui.links = { rows, done: 0 }, show = () => { if (top().v === 'links') { const y = scrollY; render(); scrollTo(0, y); } }; show();
    const foods = [], todo = [...rows], one = async () => {
      for (let x; (x = todo.shift());) {
        x.state = 'busy'; show();
        try {
          const page = await S.fetchPage(x.url);
          if (x.idea) x.state = 'live';
          else {
            const r = db.recipes.find(y => y.id === x.id), d = JSON.parse(JSON.stringify(r)); let w = Web.read(page.html, page.url), ai = false;
            if (!w || !w.ingredients.length) { ai = true; const p = window.Extras.social(x.url) ? window.Extras.post(page).text : ''; w = fromAI(await S.readRecipe({ text: p || Web.text(page.html) }), {}); }
            if (!w.ingredients.length && !w.steps.length) throw new Error('No recipe');
            Object.assign(d, { ingredients: w.ingredients, steps: w.steps, servings: w.servings || d.servings, minutes: w.minutes || d.minutes, video_url: d.video_url || w.video_url || '', notes: [d.notes, ai ? 'Read from the website by Google AI. Check the amounts.' : ''].filter(Boolean).join('\n\n') });
            await fetchPhotos(d, d.photo_path ? null : w.image, S.fetchImage);
            if (d.file) d.photo_path = await S.addPhoto(d.file);
            const steps = []; for (const s of d.steps) { const photo = s.file ? await S.addPhoto(s.file) : s.photo; steps.push(stepOut(s, photo)); }
            for (const k of ['file', 'preview', 'warn']) delete d[k];
            await S.save({ ...d, steps }, d.id); x.state = 'ok'; if (w.food) foods.push([d.id, w.food]);
          }
        } catch (e) { console.error(x.url, e); x.state = /\((404|410)\)/.test(e.message) ? 'dead' : /could not be reached|\(5\d\d\)|load failed|failed to fetch/i.test(e.message) ? 'down' : /did not allow|\(\d{3}\)/i.test(e.message) ? 'blocked' : 'none'; if (x.idea && x.state === 'none') x.state = 'live'; }
        L.done++; show();
      }
    };
    await Promise.all([one(), one()]);
    const order = ['dead', 'ok', 'blocked', 'none', 'down', 'live']; rows.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state)); await reload(); for (const f of foods) await X.keepWeb(...f).catch(console.error); show();
  }
  // Takes dead links out. A recipe goes only when nothing else is left in it: no video, photo or text.
  async function linksDrop() {
    const L = ui.links, dead = L.rows.filter(x => x.state === 'dead'); let gone = 0, cut = 0;
    for (const id of new Set(dead.map(x => x.id))) {
      const r = db.recipes.find(x => x.id === id); if (!r) continue;
      const bad = dead.filter(x => x.id === id).map(x => x.url), hit = u => bad.includes(u) || bad.includes(safeUrl(u));
      const notes = (r.notes || '').split('\n').filter(l => !(l.match(/https?:\/\/[^\s<>"]+/g) || []).some(hit)).join('\n').trim(), source_url = hit(r.source_url) ? '' : r.source_url;
      const left = r.ingredients.length || r.steps.length || r.video_url || r.photo_path || source_url || notes.replace(/Only a link was saved in OneNote\.?/gi, '').trim();
      if (left) { await S.save({ ...r, notes, source_url }, r.id); cut++; } else { await S.remove(r.id); drop(photosOf(r)); gone++; }
    }
    L.rows = L.rows.filter(x => x.state !== 'dead'); L.done = L.rows.length; await reload(); render();
    toast([gone && 'Removed ' + gone + (gone === 1 ? ' recipe' : ' recipes'), cut && 'took the dead link out of ' + cut + (cut === 1 ? ' recipe that has' : ' recipes that have') + ' more in it'].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()));
  }
  // ---------- Google AI reads a recipe ----------
  const say = t => { const b = $('#busy'); if (b) b.textContent = t; };
  function fromAI(r, extra) {
    const s = (x, n) => String(x == null ? '' : x).trim().slice(0, n), int = (x, m) => Number.isFinite(+x) && +x >= 1 ? Math.min(m, Math.round(+x)) : null;
    const ingredients = (r.ingredients || []).slice(0, 200).map(i => s(i.heading, 200) && !s(i.en, 200) ? { head: s(i.heading, 200) } : { amount: s(i.amount, 40), unit: UNITS.includes(s(i.unit, 20)) ? s(i.unit, 20) : '', en: s(i.en, 200), nl: s(i.nl, 200), note: [UNITS.includes(s(i.unit, 20)) ? '' : s(i.unit, 20), s(i.note, 300)].filter(Boolean).join(', ') }).filter(i => 'head' in i || i.en || i.nl);
    const d = { ...blank(), title: s(r.title, 200) || 'Untitled recipe', category: CATS.includes(r.category) ? r.category : '', cuisine: s(r.cuisine, 60), servings: int(r.servings, 99), minutes: int(r.minutes, 10000), ingredients, steps: X.useTimes((r.steps || []).slice(0, 100).map(x => ({ text: s(x, 5000) })), extra.video_url || (r.times || []).length ? r.times : []).filter(x => x.text), notes: s(r.notes, 20000), ...extra };
    d.warn = 'Google AI filled this in. Compare the amounts with the original before you save.';
    return d;
  }
  async function watchVideo(f) {
    if (f.size > 45e6) throw new Error('This video is ' + Math.round(f.size / 1e6) + ' MB. At most 45 MB works. Cut off a part in Photos with Edit, and try again.');
    if (navigator.onLine === false) throw new Error('No internet. Try again when you are online.');
    const at = top(); if (at.busy) return; at.busy = true; $$('.page .btn.file').forEach(b => { b.inert = true; b.style.opacity = '.5'; }); say('Sending and watching the video… this can take two minutes. Keep the app open.');
    try { const r = await S.readVideo(f); if (top() !== at) return; const link = /^https?:\/\//i.test(at.link || '') ? at.link.slice(0, 2000) : ''; openDraft(fromAI({ ...r, times: [] }, link ? { source: 'web', source_url: link } : { source: 'file' })); dirty = true; }
    finally { at.busy = false; $$('.page .btn.file').forEach(b => { b.inert = false; b.style.opacity = ''; }); say(''); }
  }
  async function scan(fs) {
    if (fs.length > 8) throw new Error('Choose at most 8 files.');
    const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('This file could not be read.')); r.readAsDataURL(b); });
    say('Reading the recipe… this can take half a minute.');
    try {
      const docs = fs.filter(window.Extras.isWord); if (docs.length && docs.length < fs.length) throw new Error('Choose Word documents on their own, without photos or PDFs.');
      if (docs.length) {
        const ws = []; for (const f of docs) ws.push(await window.Extras.word(f)); const text = ws.map(w => w.text).join('\n\n').trim(), pics = ws.flatMap(w => w.pics);
        if (text.length < 60) { if (!pics.length) throw new Error('No recipe text was found in this Word document.'); fs = pics.slice(0, 8); } // the pages are pictures: read those
        else { const d = fromAI(await S.readRecipe({ text }), { source: 'photo' }); if (pics.length) await fetchPhotos(d, 'word', async () => pics[0]).catch(e => console.warn(e)); if (top().v !== 'scan') return; openDraft(d); dirty = true; return; }
      }
      const files = []; for (const f of fs) { const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''), b = pdf ? f : await S.shrink(f, 1800); files.push({ type: pdf ? 'application/pdf' : 'image/jpeg', data: await b64(b) }); }
      if (files.reduce((n, f) => n + f.data.length, 0) > 13e6) throw new Error('These files are too large together. Choose fewer files.');
      const r = await S.readRecipe({ files }); if (top().v !== 'scan') return;
      openDraft(fromAI(r, { source: 'photo' })); dirty = true;
    } finally { say(''); }
  }
  const forms = {
    login: async f => { await S.signIn(f.email.value.trim(), f.password.value); await enter(); },
    password: async f => { await S.password(f.password.value); f.reset(); toast('Password changed'); },
    web: async f => {
      let link = $('#link', f).value.trim(), soc = window.Extras.social(link); const yt = Web.youtube(link);
      say(yt ? 'Watching the video… this can take a minute.' : 'Getting the page…');
      try {
        if (yt) { const r = await S.readRecipe({ video: 'https://www.youtube.com/watch?v=' + yt.id }); if (top().v !== 'web') return; openDraft(fromAI(r, { source: 'web', video_url: 'https://youtu.be/' + yt.id })); dirty = true; return; }
        if (soc) { const p = await X.fromPost(link, soc); if (!p || !p.site) return; link = p.site; say('Getting the page…'); }
        const page = await S.fetchPage(link), r = Web.read(page.html, page.url);
        if (!r) { say('Reading the page with Google AI…'); const x = await S.readRecipe({ text: Web.text(page.html) }); if (top().v !== 'web') return; openDraft(fromAI(x, { source: 'web', source_url: page.url.slice(0, 2000) })); dirty = true; return; }
        const n = r.steps.filter(s => s.image).length; say(n ? 'Getting ' + n + ' step photos…' : 'Reading the recipe…');
        const d = { ...blank(), title: r.title, servings: r.servings, minutes: r.minutes, ingredients: r.ingredients, steps: r.steps, video_url: r.video_url, food: r.food, source: 'web', source_url: page.url.slice(0, 2000) };
        await fetchPhotos(d, r.image, S.fetchImage);
        if (top().v !== 'web') return;
        openDraft(d); dirty = true;
      } finally { say(''); }
    },
    paste: async () => { const all = $('#pasted').value, r = T.recipe(all); if (!r.ingredients.length && !S.demo) { say('Reading the recipe…'); try { const d = fromAI(await S.readRecipe({ text: all }), { source: 'text' }); if (top().v === 'paste') { openDraft(d); dirty = true; } return; } catch (e) { console.error(e); } finally { say(''); } if (top().v !== 'paste') return; } const d = { ...blank(), ...r, source: r.source_url ? 'web' : 'text' }; d.steps = r.steps.map(s => ({ text: s.text })); delete d.lang; delete d.image; if (!r.ingredients.length) d.warn = 'No ingredients were found. Check the notes and method below.'; openDraft(d); dirty = true; },
    recipe: saveDraft,
    shop: async f => {
      const text = f.elements.link.value.trim(), k = f.dataset.k; if (!text) return; const x = window.Groceries.shopLink(text);
      if (!x) { toast('This is not a link. It should start with https://', true); return; }
      if (x.ah) { if (!db.ah) throw new Error(NEED_SQL); await S.ahSave({ key: k, product_id: x.ah.id, name: (x.name || x.ah.name).slice(0, 120) }); }
      else { if (!db.shops) throw new Error(NEED_SQL); await S.shopSave({ key: k, url: x.url, shop: x.shop, name: x.name }); }
      await lists(); again(); toast('Saved: ' + x.shop + (x.ah ? '. It also goes in the AH basket.' : ''));
    },
    grocery: async f => {
      const line = f.elements.line.value.trim(); if (!line) return;
      const i = T.ingredient(line), m = P.exact(i.en) || P.exact(i.nl), en = m ? m.en : i.en || i.nl || line, nl = m ? m.nl : i.nl || '', key = (m ? m.en : en).trim().toLowerCase().slice(0, 120);
      await S.groceriesSave([{ key, en: en.slice(0, 120), nl: nl.slice(0, 120), grp: m ? m.group : 'Other', amount: [i.amount, i.unit].filter(Boolean).join(' ').slice(0, 60), wanted: true, done: false, hidden: false }]);
      await lists(); again(); $('[name=line]').focus();
    },
    pack: async f => { const s = db.stock.find(x => x.id === top().id), xs = packsOf(s), p = xs.find(y => y.n === top().n), v = k => f.elements[k].value.trim(); if (!p) return back(); Object.assign(p, { brand: v('brand'), size: v('size'), date: '' }); if (v('count') !== '') Q.setCount(p, +v('count')); p.date = f.elements.date.value || ''; const none = xs.every(y => y.out); await putPacks(s, xs, none ? { status: 'out' } : s.status === 'out' ? { status: 'in' } : {}); dirty = false; await reload(); toast('Saved'); return back(); },
    stock: async f => {
      const v = k => f.elements[k].value.trim(), en = v('en'); if (!en) { toast('Fill in the name.', true); return; }
      const x = { en, nl: v('nl') || T.toDutch(en), brand: f.elements.brand ? v('brand') : undefined, grp: v('grp'), status: f.elements.status.value, note: v('note'), counts: itemKey(v('counts') || en), swap: itemKey(v('swap')) };
      const m = P.exact(x.counts); if (m && x.grp === 'Other') x.grp = m.group;
      if (f.elements.frozen) x.frozen = f.elements.frozen.checked;
      if (f.elements.pack) { x.pack = v('pack'); x.best_before = f.elements.best_before.value || null; }
      if (f.dataset.id) x.id = f.dataset.id; const was = x.id && db.stock.find(s => s.id === x.id); await S.stockSave(x);
      const pic = was && stockKey(was) !== stockKey(x) && (db.foods || []).find(y => y.key === stockKey(was)); if (pic) { await S.foodPhoto(stockKey(x), pic.photo_path); await S.foodPhoto(pic.key, null); } if (was && stockKey(was) !== stockKey(x)) for (const y of packs(stockKey(was))) await movePhoto(y.key, stockKey(x) + y.key.slice(stockKey(was).length)); // the photo moves along with a new name
      const good = x.id || await saveNew(stockKey(x)); dirty = false; await reload(); ui.shelf = 'home'; toast(good ? 'Saved ' + en : en + ' is saved, but the photo is not. Add it from the list.', !good); return back();
    },
    item: async f => {
      const k = f.dataset.k, en = k || T.norm(f.elements.en.value), nl = f.elements.nl.value.trim(), same = f.elements.same ? f.elements.same.value.toLowerCase() : '';
      if (!en || !nl) { toast('Fill in both names.', true); return; }
      await S.learn([{ en, nl, grp: f.elements.grp.value, same_as: same }]); const good = k || await saveNew(en.toLowerCase().slice(0, 120)); dirty = false; await reload(); toast(!good ? en + ' is saved, but the photo is not. Add it from its page.' : same ? 'Merged into ' + f.elements.same.value : 'Saved ' + en); return back();
    }
  };
  F = window.Family({ S, db, ui, P, T, esc, $, $$, icon, bar, tabs, picture, face, member, score, time, go, back, again, home, top, toast, fail, ask, sheet, lists, reload, lacks, stocked, atHome, usage, itemKey, planned, kept, factor, portions, amt, words, card, mainsOf, openDraft, linkOnly, sites, fillButton: () => X.fillButton(), stockKey, seen, shopsOf, picOrAdd, root, NEED_SQL, CATS });
  X = window.Extras({ stepText, TONES, S, db, ui, P, T, esc, $, icon, bar, go, back, again, top, toast, ask, lists, reload, time, factor, words, usage, blank, fromAI, fetchPhotos, awake, NEED_SQL, say: t => say(t), openDraft: (d, d_) => { openDraft(d); dirty = !!d_; } });
  Object.assign(views, X.views); Object.assign(acts, X.acts); Object.assign(forms, X.forms); Object.assign(EXTRA, X.EXTRA);
  const C = window.Cook({ S, db, ui, P, T, esc, $, icon, bar, go, again, top, toast, lists, line: F.line, about: F.about, time, usage, lacks, stocked, atHome, itemKey, frozen: F.frozen, kept, fromAI, fail, openDraft: (d, d_) => { openDraft(d); dirty = !!d_; } });
  B = window.Shopping({ ask, S, db, ui, T, P, esc, $, $$, icon, bar, go, back, top, toast, again, lists, shopsOf, foodPic, hits, safeUrl, stuff: F.stuff, tip: X.tip, NEED_SQL });
  Object.assign(views, B.views); Object.assign(acts, B.acts);
  Object.assign(views, C.views); Object.assign(acts, C.acts);
  Object.assign(views, F.views); Object.assign(acts, F.acts); Object.assign(forms, F.forms);
  root.addEventListener('submit', e => { e.preventDefault(); busy(e.submitter || $('.btn:not([type])', e.target), () => forms[e.target.dataset.form](e.target)); });

  // The Share button on the iPhone opens this app with ?add=the link. You still tap the button to fetch it.
  let sentLink = ''; try { const m = decodeURIComponent(new URLSearchParams(location.search).get('add') || '').match(/https?:\/\/\S+/); if (new URLSearchParams(location.search).has('add')) { sentLink = m ? m[0].slice(0, 2000) : ''; history.replaceState(null, '', location.pathname); } } catch (e) { /* not a usable link */ }
  // Links from the family home page: ?open=recipe.<id>, stock.<id>, groceries or week
  const wanted = (() => { try { const p = new URLSearchParams(location.search), o = /^(recipe|stock)\.([\w-]{1,60})$|^(groceries|week|stockcheck)$/.exec(p.get('open') || ''); if (!p.has('open')) return null; const from = p.get('from') === 'home'; history.replaceState(null, '', location.pathname); return o && { v: o[1] || o[3], id: o[2], from }; } catch (e) { return null; } })();
  let opened = false;
  function openWanted() {
    if (!wanted || opened || top().v !== 'home') return; opened = true; const { v, id } = wanted;
    if (v === 'recipe') { if (!db.recipes.some(r => r.id === id)) return toast('This recipe is no longer there.', true); go('recipe', { id }); }
    else if (v === 'stock') { if (!(db.stock || []).some(s => s.id === id)) return toast('This ingredient is no longer on the list.', true); go('stockitem', { id }); }
    else acts[v]();
    homeward = wanted.from;
  }
  const calm = () => LIVE.includes(top().v) && !$('dialog') && !['q', 'iq'].includes((document.activeElement || {}).id) && (document.activeElement || {}).name !== 'line'; // nothing being typed or chosen
  const people = () => { if (S.demo || member(S.me)) return true; stack = [{ v: 'stranger' }]; render(); return false; };
  // Get what is new, and send what was waiting. Without a connection the saved copy stays on the screen.
  let busyNet = false;
  async function catchUp() {
    if (busyNet) return; busyNet = true;
    try { await S.sync(); const was = JSON.stringify([db.recipes, db.groceries, db.plan, db.stock, db.meals, Object.keys(db.photos).length]); await reload(); if (people() && calm() && was !== JSON.stringify([db.recipes, db.groceries, db.plan, db.stock, db.meals, Object.keys(db.photos).length])) again(); }
    finally { busyNet = false; }
  }
  S.tell = n => window.Offline.say(!S.offline ? '' : n ? `No internet. ${n === 1 ? '1 change is' : n + ' changes are'} saved here and will be sent later.` : 'No internet. You see the saved copy.');
  async function first() { // the saved copy is on the screen at once; the newest version follows
    const old = await S.saved(); if (!old) return false;
    use(old.d); db.photos = old.photos; if (!member(S.me)) return false; show();
    if (navigator.onLine === false) S.down();
    (async () => { if (!(await window.Offline.within(S.session(), 9000))) { await window.Offline.clear(); stack = [{ v: 'login' }]; render(); return; } await catchUp(); live(); })().catch(e => { if (window.Offline.isNet(e)) S.down(); else fail(e); });
    return true;
  }
  let watching = false;
  function live() {
    if (watching || S.demo || !member(S.me)) return; watching = true;
    try { S.watch(() => { if (S.offline || document.hidden) return; lists().then(() => { if (calm()) again(); }).catch(() => {}); }); } catch (e) { console.warn('No live updates', e); }
  }
  addEventListener('online', () => { if (S.me && !S.demo) S.sync().then(() => S.session()).then(catchUp).then(live).catch(() => {}); });
  setInterval(() => { if (S.offline && S.me && !document.hidden) S.session().then(catchUp).then(live).catch(() => {}); }, 20000);
  async function enter() { await reload(); show(); live(); }
  function show() { stack = [{ v: S.demo || member(S.me) ? 'home' : 'stranger' }]; render(); openWanted(); if (sentLink && top().v === 'home') { go('web'); if ($('#link')) $('#link').value = sentLink; sentLink = ''; } if (member(S.me)) F.resumeOven(); }
  (async () => {
    let backFromMs = false;
    try { backFromMs = await ON.start(); } catch (e) { fail(e); }
    try {
      if (!(!S.demo && !backFromMs && await first())) {
        if (!(await S.session())) { stack = [{ v: 'login' }]; render(); return; }
        await enter();
      }
      if (backFromMs && member(S.me)) { stack.push({ v: 'add' }); acts.onenote(); }
    } catch (e) { fail(e); root.innerHTML = door('<h1>Could not load</h1><p>Check your connection and try again.</p><button class="btn" id="retry">Try again</button>'); $('#retry').onclick = () => location.reload(); }
  })();
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('.usual')) ui.usual = e.target.open; }, true);
  document.addEventListener('click', e => { const a = e.target.closest('a[data-sent]'); if (a) { ui.sent = a.dataset.sent; setTimeout(() => { if (top().v === 'ah') again(); }, 800); } });
  // While the grocery list is open, show what the other phone ticks.
  setInterval(() => { if (S.demo || !S.me || document.hidden || top().v !== 'groceries' || !db.groceries || $('dialog') || (document.activeElement || {}).name === 'line') return; const was = JSON.stringify([db.stock, db.plan, db.groceries]); if (S.live && Date.now() % 60000 > 15000) return; lists().then(() => { if (top().v === 'groceries' && !$('dialog') && was !== JSON.stringify([db.stock, db.plan, db.groceries])) again(); }).catch(() => {}); }, 15000);
  const LIVE = ['home', 'recipe', 'pantry', 'groceries', 'ah', 'week', 'books', 'book', 'diary', 'votes', 'todo'];
  // Fetch changes made on the other phone when the app comes back into view.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !S.demo && S.me && LIVE.includes(top().v)) catchUp().catch(console.error); });

  // Browsers keep old files for a while. When a newer version is online, the app loads it by itself.
  let looked = 0;
  async function fresh() {
    if (!window.APP_VERSION || S.demo || Date.now() - looked < 60000) return;
    looked = Date.now();
    try {
      const r = await fetch('version.txt?t=' + looked, { cache: 'no-store' }), v = r.ok ? (await r.text()).trim() : '';
      if (!/^\w{8}$/.test(v) || v === window.APP_VERSION || dirty || top().v === 'cook' || top().v === 'edit') return;
      if (sessionStorage.getItem('v') === v) return; // tried already, so do not keep reloading
      sessionStorage.setItem('v', v); location.replace('./?v=' + v);
    } catch (e) { /* offline, or no storage: stay on this version */ }
  }
  fresh();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh(); });
})();
