// Cook with what we have: photos of ingredients or a few things we choose, our own recipes first, then new ideas from Google AI.
window.Cook = c => {
  'use strict';
  const { S, db, ui, P, T, esc, $, icon, bar, go, again, top, toast, lists, line, about, time, usage, lacks, stocked, atHome, itemKey, frozen, kept, fromAI, openDraft, fail } = c, MOST = 6;
  const NEED_AI = 'Google AI needs its update in Supabase first (the function fetch-page in the chat).';
  // What can stand in for each other in a dish.
  const ALIKE = [['chicken', 'chicken breast', 'chicken thighs', 'chicken legs', 'chicken wings'], ['minced beef', 'minced meat', 'ground sirloin'], ['beef', 'steak'], ['onions', 'red onions', 'shallots'], ['tomatoes', 'cherry tomatoes'], ['broccoli', 'broccolini', 'chinese broccoli'], ['bell peppers', 'roasted red pepper'], ['white fish', 'sea bass', 'redfish fillets'], ['sausages', 'smoked sausage'], ['lettuce', 'mixed greens'], ['yoghurt', 'greek yoghurt']];
  const alike = k => ALIKE.find(l => l.includes(k)) || [k], name = k => (P.exact(k) || { en: k[0].toUpperCase() + k.slice(1) }).en, chosen = () => [...ui.use], count = (x, one, many) => `${x} ${x === 1 ? one : many || one + 's'}`;
  const list = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
  const page = (title, inner) => `<div>${bar(title)}<main class="page wide cookpage">${inner}</main></div>`;
  ui.shots = []; ui.seen = []; ui.reading = false; ui.asking = false;
  let saved = null; try { saved = JSON.parse(localStorage.getItem('cook-ideas')); } catch (e) { saved = null; }
  const key = () => chosen().sort().join('|'), ideas = () => saved && saved.key === key() ? saved.ideas : [], people = () => Math.min(20, Math.max(1, +kept('cookfor') || 4));

  /* ---------- our own recipes ---------- */
  function own() {
    const want = chosen();
    return db.recipes.filter(r => r.category !== 'Ideas').map(r => { const u = usage().of.get(r.id) || new Map(), on = want.map(k => alike(k).find(a => u.has(a)) && [k, u.has(k) ? k : alike(k).find(a => u.has(a))]).filter(Boolean); return { r, on, need: lacks(r).filter(x => !want.some(k => alike(k).includes(x.k))) }; })
      .filter(x => x.on.length).sort((a, b) => b.on.length - a.on.length || a.need.length - b.need.length || a.r.title.localeCompare(b.r.title));
  }
  function ownList() {
    const xs = own(), all = ui.use.size, best = xs.length ? xs[0].on.length : 0; if (!xs.length) return '<p class="muted">None of our own recipes uses this yet.</p>';
    const groups = [...new Set(xs.map(x => x.on.length))].filter(k => k === best || k > 1 || xs.filter(x => x.on.length > 1).length < 5), row = x => line(x.r, 'Uses ' + esc(list(x.on.map(o => name(o[1]).toLowerCase()))) + (stocked() ? x.need.length ? '. Need ' + count(x.need.length, 'thing') : '. You have the rest' : ''));
    return groups.map(k => { const g = xs.filter(x => x.on.length === k), most = ui.cookmore === k ? 60 : 8; return `<h3>${all === 1 ? 'With ' + esc(name(chosen()[0]).toLowerCase()) : k === all ? all === 2 ? 'Uses both' : `Uses all ${all}` : `Uses ${k} of ${all}`}</h3>${g.slice(0, most).map(row).join('')}${g.length > most ? `<button class="link" data-do="cookmore" data-k="${k}">Show ${Math.min(60, g.length) - most} more</button>` : ''}`; }).join('');
  }

  /* ---------- new ideas ---------- */
  const known = i => P.matches(i).map(m => m.en.toLowerCase()), have = i => { const ks = known(i); return !ks.length ? chosen().some(k => (i.en || '').toLowerCase().includes(k)) : ks.some(k => k === 'water' || atHome().has(k) || chosen().some(u => alike(u).includes(k))); };
  const buy = d => d.ingredients.filter(i => !i.head && !have(i)).map(i => i.en || i.nl), read = x => fromAI(x, { source: 'typed' });
  function ideaList() {
    const xs = ideas(), ask = `<div class="fld cookfor"><span>For how many people?</span><div class="step"><button type="button" class="icon" data-do="cookfor" data-d="-1" aria-label="Fewer people">${icon('minus')}</button><b>${people()}</b><button type="button" class="icon" data-do="cookfor" data-d="1" aria-label="More people">${icon('plus')}</button></div></div>`;
    if (ui.asking) return '<p class="muted" role="status">Google AI is thinking of three dishes. This can take up to a minute…</p>';
    return `${xs.length ? xs.map((x, i) => { const d = read(x), b = buy(d); return `<button class="idea" data-do="idea" data-i="${i}"><b>${esc(d.title)}</b><span>${esc(x.why || '')}</span><small>${esc([d.minutes ? time(d.minutes) : '', d.servings ? 'for ' + d.servings : '', b.length ? 'need ' + list(b.map(y => y.toLowerCase())) : 'you have everything'].filter(Boolean).join(' · '))}</small></button>`; }).join('') : '<p class="muted">Google AI can make up three dishes with these ingredients and the rest of what you have at home.</p>'}${ask}<button class="btn second" data-do="cookask">${xs.length ? 'Three other ideas' : 'Suggest three new recipes'}</button>`;
  }

  const views = {
    useup: () => {
      const inHouse = (db.stock || []).filter(s => !s.frozen && (s.status === 'in' || s.status === 'low')), k = s => itemKey(s.counts) || s.en.toLowerCase(), one = xs => [...new Map(xs.map(s => [k(s), s])).keys()], chip = x => `<button data-do="use" data-k="${esc(x)}" aria-pressed="${ui.use.has(x)}">${esc(name(x))}</button>`;
      const fresh = one(inHouse.filter(s => /^(Vegetables|Fruit|Meat|Fish|Meat and fish|Dairy and eggs|Herbs|Fresh herbs)$/.test(s.grp))), dry = one(inHouse.filter(s => /^(Cheese|Grains and pasta|Tins and jars|Bread|Nuts and seeds)$/.test(s.grp))), n = ui.use.size;
      const shots = ui.shots.length ? `<ul class="shots">${ui.shots.map((s, i) => `<li><img src="${s.url}" alt="Photo ${i + 1}"><button class="icon" data-do="shotdrop" data-i="${i}" aria-label="Remove photo ${i + 1}"${ui.reading ? ' disabled' : ''}>${icon('close')}</button></li>`).join('')}</ul>` : '';
      return page('Cook with what we have', `<p class="muted">Take photos of what you have, or choose about three things you want to cook with.</p>
        <section><h2>From photos</h2>${shots}${ui.reading ? '<p class="muted" role="status">Looking for ingredients. This can take half a minute…</p>' : `${ui.shots.length < MOST ? `<label class="btn second file">${icon('photo')}${ui.shots.length ? 'Add another photo' : 'Take or choose photos'}<input type="file" id="cookshots" accept="image/*" multiple></label>` : ''}${ui.shots.length ? `<button class="btn" data-do="cookread">Find the ingredients in ${count(ui.shots.length, 'photo')}</button>` : ''}`}</section>
        <section><div class="row"><h2>Cook with</h2>${n ? '<button class="link" data-do="cookclear">Start again</button>' : ''}</div>${n ? `<div class="tags on">${chosen().map(x => `<button data-do="use" data-k="${esc(x)}" aria-pressed="true" aria-label="${esc(name(x))}, tap to remove">${esc(name(x))}${icon('close')}</button>`).join('')}</div>` : ''}${ui.seen.length ? `<p class="muted">Found in your photos. Tap what is wrong or what you do not want to use.</p>${ui.seen.some(x => !ui.use.has(x)) ? `<p class="muted">Taken out, tap to put back:</p><div class="tags">${ui.seen.filter(x => !ui.use.has(x)).map(chip).join('')}</div>` : ''}` : ''}<form data-form="useup" class="quick"><label class="search">${icon('plus')}<input name="line" maxlength="80" list="master2" aria-label="Add an ingredient" placeholder="Half a cabbage, cream…" autocomplete="off" enterkeyhint="done"></label></form></section>
        ${fresh.length ? `<section><h2>In the fridge and basket</h2><div class="tags">${fresh.map(chip).join('')}</div></section>` : ''}
        <section><div class="row"><h2>In the freezer</h2>${frozen().length ? '<button class="link" data-do="freezerlist">Change</button>' : ''}</div><div class="tags">${one(frozen()).map(chip).join('')}</div><form data-form="freezer" class="quick"><label class="search">${icon('snow')}<input name="line" maxlength="120" list="master2" aria-label="Add to the freezer" placeholder="Add to the freezer: chicken thighs…" autocomplete="off" enterkeyhint="done"></label></form></section>
        ${dry.length ? `<section><h2>In the cupboard</h2><div class="tags">${dry.map(chip).join('')}</div></section>` : ''}
        <datalist id="master2">${P.all().map(x => `<option value="${esc(x.en)}">`).join('')}</datalist>
        ${n ? `<div class="dock"><button class="btn" data-do="cookgo">Find recipes with ${n === 1 ? esc(name(chosen()[0]).toLowerCase()) : 'these ' + n}</button></div>` : ''}`);
    },
    cookwith: () => page('What we can cook', ui.use.size ? `<p class="muted">With ${esc(list(chosen().map(k => name(k).toLowerCase())))}.</p><section><h2>From our own recipes</h2>${ownList()}</section><section><h2>New ideas</h2>${ideaList()}</section>` : '<p>Go back and choose something first.</p>'),
    idea: ({ i }) => {
      const x = ideas()[i]; if (!x) return page('New idea', '<p>This idea is no longer here. Go back and ask again.</p>'); const d = read(x), b = buy(d);
      return page('New idea', `<h1>${esc(d.title)}</h1><p>${esc(x.why || '')}</p><p class="muted">${esc([d.minutes ? time(d.minutes) : '', d.servings ? 'for ' + count(d.servings, 'person', 'people') : '', d.cuisine].filter(Boolean).join(' · '))}</p>
        <p class="gap">Google AI made this up and nobody has tried it. Check the amounts and times, and that meat and fish are cooked through.</p>
        <section><h2>Ingredients</h2><ul class="cooking">${d.ingredients.map(y => y.head ? `<li><b>${esc(y.head)}</b></li>` : `<li><span>${esc([y.amount, y.unit, y.en || y.nl].filter(Boolean).join(' '))}${y.note ? `<small>${esc(y.note)}</small>` : ''}</span><small>${have(y) ? 'At home' : 'To buy'}</small></li>`).join('')}</ul>${b.length ? '' : '<p class="muted">You have everything.</p>'}</section>
        <section><h2>Method</h2><ol class="how2">${d.steps.map(s => `<li>${esc(s.text)}</li>`).join('')}</ol></section>${d.notes ? `<section><h2>Tips</h2><p>${esc(d.notes)}</p></section>` : ''}<div class="dock"><button class="btn" data-do="ideasave" data-i="${i}">Check and save this recipe</button></div>`);
    }
  };

  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('This photo could not be read.')); r.readAsDataURL(b); });
  const here = v => { if (top().v === v) { const y = scrollY; again(); scrollTo(0, y); return true; } return false; };
  const drop = xs => xs.forEach(s => URL.revokeObjectURL(s.url));
  const acts = {
    cookgo: () => { ui.cookmore = 0; go('cookwith'); }, cookclear: () => { ui.use.clear(); ui.seen = []; drop(ui.shots); ui.shots = []; again(); }, cookmore: b => { ui.cookmore = +b.dataset.k; here('cookwith'); },
    cookfor: b => { kept('cookfor', Math.min(20, Math.max(1, people() + +b.dataset.d))); here('cookwith'); }, shotdrop: b => { drop(ui.shots.splice(+b.dataset.i, 1)); here('useup'); }, idea: b => go('idea', { i: +b.dataset.i }),
    cookread: async () => {
      if (ui.reading) return; const shots = ui.shots; ui.reading = true; here('useup');
      try {
        let d; try { d = await S.ai({ look: true, files: await Promise.all(shots.map(async s => ({ type: 'image/jpeg', data: await b64(s.blob) }))) }); } catch (e) { throw /No recipe was found/.test(e.message) ? new Error(NEED_AI) : e; } if (!d.items) throw new Error(NEED_AI);
        const got = [...new Set(d.items.map(i => { const m = P.exact(i.en || '') || P.exact(i.nl || ''); return (m ? m.en : i.en || i.nl || '').trim().toLowerCase().slice(0, 80); }).filter(Boolean))];
        if (got.length) { ui.seen = [...new Set([...ui.seen, ...got])]; got.forEach(k => ui.use.add(k)); drop(shots); ui.shots = []; } ui.reading = false; const on = here('useup'); toast(got.length ? count(got.length, 'ingredient') + ' found' + (on ? '. Please check them.' : ' in your photos') : 'No ingredients found. Try closer and with more light.', !got.length);
      } finally { if (ui.reading) { ui.reading = false; here('useup'); } }
    },
    cookask: async () => {
      if (ui.asking) return; const k = key(), was = ideas(), not = [...new Set([...(saved && saved.key === k ? saved.not || [] : []), ...was.map(x => x.title)])].slice(-15); ui.asking = true; here('cookwith');
      try {
        const d = await S.ai({ cook: { use: chosen().map(name).slice(0, 30), have: [...atHome().keys()].map(name).slice(0, 250), people: people(), not } }); if (!d.ideas || !d.ideas.length) throw new Error('No ideas came back. Try again, or choose other ingredients.');
        saved = { key: k, ideas: d.ideas.slice(0, 3), not }; try { localStorage.setItem('cook-ideas', JSON.stringify(saved)); } catch (e) { /* no room: they stay until the app closes */ } ui.asking = false; if (!here('cookwith')) toast('Your new recipe ideas are ready');
      } finally { if (ui.asking) { ui.asking = false; here('cookwith'); } }
    },
    ideasave: b => { const x = ideas()[+b.dataset.i]; if (!x) return; const d = read(x); d.notes = [d.notes, 'Idea from Google AI. Not tried yet.'].filter(Boolean).join('\n\n'); d.warn = 'Google AI made this recipe up. Check the amounts and times before you save.'; openDraft(d, true); }
  };
  async function add(files) {
    const room = MOST - ui.shots.length, fs = [...files]; if (fs.length > room) toast(`At most ${MOST} photos at a time.`);
    for (const f of fs.slice(0, room)) { const blob = await S.shrink(f, 1600); ui.shots.push({ blob, url: URL.createObjectURL(blob) }); } here('useup');
  }
  document.addEventListener('change', e => { if (e.target.id === 'cookshots') { const f = [...e.target.files]; e.target.value = ''; add(f).catch(fail); } });
  return { views, acts };
};
