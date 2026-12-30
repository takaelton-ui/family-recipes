// Where recipes are kept. With no Supabase settings the app runs as a demo in memory.
(function () {
  'use strict';
  const cfg = window.APP_CONFIG || {};

  async function shrink(file, max = 1400) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('This picture could not be read.')); i.src = url; });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('This picture could not be saved.')), 'image/jpeg', 0.82));
    } finally { URL.revokeObjectURL(url); }
  }
  const FIELDS = ['title', 'owner_id', 'category', 'cuisine', 'tags', 'servings', 'minutes', 'ingredients', 'steps', 'notes', 'source', 'source_url', 'video_url', 'onenote_id', 'photo_path'];
  const pick = r => Object.fromEntries(FIELDS.filter(k => k in r).map(k => [k, r[k]]));

  function demo() {
    const ing = (amount, unit, en, nl, note) => ({ amount, unit, en, nl, note: note || '' });
    const who = cfg.demoNames || ['You', 'Partner']; // real names live in the database, not in this public code
    const members = [{ user_id: 'a', name: who[0], color: '#1F4FA3', sort: 1 }, { user_id: 'b', name: who[1], color: '#8A2F6B', sort: 2 }];
    let n = 0;
    const mk = (title, owner_id, servings, minutes, ingredients, steps) => ({ id: 'd' + ++n, title, owner_id, servings, minutes, ingredients, steps: steps.map(x => typeof x === 'string' ? { text: x } : x), notes: '', category: '', cuisine: '', tags: [], source: 'typed', source_url: '', video_url: '', onenote_id: null, photo_path: null });
    const recipes = [
      mk('Lemon roast chicken', 'a', 4, 80, [ing('1.5', 'kg', 'Whole chicken', 'Hele kip'), ing('800', 'g', 'Potatoes', 'Aardappelen'), ing('2', '', 'Lemons', 'Citroenen'), ing('4', '', 'Garlic cloves', 'Teentjes knoflook', 'crushed'), ing('2', 'tsp', 'Dried thyme', 'Gedroogde tijm'), ing('3', 'tbsp', 'Olive oil', 'Olijfolie')], [{ text: 'Heat the oven to 200 °C. Quarter the potatoes.' }, { text: 'Rub the chicken with oil, salt, thyme and garlic. Put half a lemon inside.' }, { text: 'Roast on top of the potatoes for about 70 minutes, until the thickest part reaches 75 °C.' }, 'Rest for 10 minutes. Squeeze over the other lemon.']),
      mk('Red lentil soup', 'b', 4, 35, [ing('250', 'g', 'Red lentils', 'Rode linzen'), ing('2', '', 'Carrots', 'Wortels', 'diced'), ing('1', '', 'Onion', 'Ui'), ing('2', 'tsp', 'Ground cumin', 'Gemalen komijn'), ing('1', 'l', 'Vegetable stock', 'Groentebouillon')], ['Soften the onion and carrots in a little oil.', 'Add the cumin, lentils and stock. Simmer for 20 minutes.', 'Blend until smooth.']),
      mk('Boerenkool stamppot', 'a', 4, 45, [ing('1.2', 'kg', 'Floury potatoes', 'Kruimige aardappelen'), ing('500', 'g', 'Curly kale', 'Boerenkool'), ing('1', '', 'Smoked sausage', 'Rookworst'), ing('100', 'ml', 'Milk', 'Melk'), ing('1', 'tbsp', 'Mustard', 'Mosterd')], ['Boil the potatoes and kale together for 20 minutes.', 'Warm the sausage as the pack says.', 'Mash with the milk and mustard.']),
      mk('Apple crumble', null, 6, 50, [ing('1', 'kg', 'Apples', 'Appels'), ing('150', 'g', 'Flour', 'Bloem'), ing('100', 'g', 'Butter', 'Boter'), ing('80', 'g', 'Sugar', 'Suiker'), ing('1', 'tsp', 'Cinnamon', 'Kaneel')], ['Slice the apples into a dish and add the cinnamon.', 'Rub the flour, butter and sugar into crumbs and scatter on top.', 'Bake at 180 °C for 35 minutes.'])
    ];
    [['Main', 'British', ['Oven', 'Chicken']], ['Soup', '', ['Vegetarian', 'Stovetop']], ['Main', 'Dutch', ['Stovetop']], ['Dessert', 'British', ['Oven', 'Vegetarian']]].forEach(([category, cuisine, tags], i) => Object.assign(recipes[i], { category, cuisine, tags }));
    if (cfg.demoRecipes) recipes.splice(0, recipes.length, ...cfg.demoRecipes.map((r, i) => ({ ...mk('', i % 3 ? 'a' : 'b', 4, null, [], []), ...r })));
    let ratings = [['d1', 'a', 5], ['d1', 'b', 4], ['d2', 'b', 5], ['d3', 'a', 4], ['d4', 'a', 4], ['d4', 'b', 5]].map(([recipe_id, user_id, stars]) => ({ recipe_id, user_id, stars }));
    const st = (en, nl, brand, grp, status, counts, swap) => ({ id: 's' + ++n, en, nl, brand, grp, status, counts: counts || en.toLowerCase(), swap: swap || '', note: '' });
    let stock = [st('Olive oil', 'Olijfolie', '', 'Oils and vinegar', 'low'), st('Dried thyme', 'Gedroogde tijm', '', 'Spices and seasoning', 'in', '', 'thyme'), st('Ground cumin', 'Gemalen komijn', '', 'Spices and seasoning', 'in', 'cumin'), st('Cinnamon', 'Kaneel', '', 'Spices and seasoning', 'in'), st('Flour', 'Bloem', '', 'Baking', 'in'), st('Raw cane sugar', 'Ruwe rietsuiker', '', 'Baking', 'in', 'cane sugar', 'sugar'), st('Mustard', 'Mosterd', '', 'Sauces and spreads', 'out'), st('Vegetable stock cubes', 'Groentebouillon', '', 'Spices and seasoning', 'in', 'stock cubes'), st('Red lentils', 'Rode linzen', '', 'Grains and pasta', 'in'), st('Onions', 'Uien', '', 'Vegetables', 'in')];
    let plan = [{ recipe_id: 'd4', servings: 6 }], groceries = [], usuals = [{ key: 'milk', en: 'Milk', nl: 'Melk', grp: 'Dairy and eggs', times: 8, last_bought: '2026-12-20' }, { key: 'olive oil', en: 'Olive oil', nl: 'Olijfolie', grp: 'Oils and vinegar', times: 3, last_bought: '2026-12-12' }, { key: 'kitchen roll', en: 'Kitchen roll', nl: 'Keukenpapier', grp: 'Other', times: 3, last_bought: '2026-12-12' }], ah = [{ key: 'butter', product_id: 193236, name: 'AH Roomboter ongezouten, 250 g' }, { key: 'olive oil', product_id: 48897, name: 'AH Olijfolie extra vierge, 0,5 l' }];
    let buyAt = [], meals = [], books = [], inBook = [], diary = [], foods = [], shops = [], nutrition = [{ recipe_id: 'd1', kcal: 1900, protein: 72, carbs: 240, sugar: 38, fat: 68, saturated: 22, fibre: 30, salt: 6, source: 'ai', mark: '' }], votes = [{ recipe_id: 'd2', user_id: 'b' }, { recipe_id: 'd3', user_id: 'b' }];
    const names = [], photos = new Map(), copy = x => JSON.parse(JSON.stringify(x));
    return {
      oven: async b => b.do === 'state' ? { linked: true, name: 'Example oven', online: true, remote: true, start: false, door: 'Closed', is: 'Ready', now: 21, running: null } : { sent: true, started: !!b.start, timed: true, stopped: true },
      demo: true, saved: async () => null, watch: () => {}, sync: async () => {}, me: 'a', session: async () => true, signIn: async () => {}, signOut: async () => {}, password: async () => {},
      load: async () => copy({ members, recipes, ratings, names, stock, plan, groceries, ah, usuals, meals, books, inBook, diary, votes, foods, shops, nutrition, buyAt }),
      loadLists: async () => copy({ stock, plan, groceries, ah, usuals, meals, books, inBook, diary, votes, foods, shops, nutrition, buyAt }),
      mealSave: async x => { const o = x.id && meals.find(y => y.id === x.id); if (o) Object.assign(o, x); else meals.push({ recipe_id: null, title: '', servings: 1, created_at: new Date().toISOString(), ...x, id: 'm' + ++n }); },
      mealDrop: async id => { meals = meals.filter(x => x.id !== id); },
      bookSave: async x => { const o = x.id && books.find(y => y.id === x.id); if (o) { Object.assign(o, x); return o.id; } books.push({ kind: 'book', guests: null, serve_at: null, ...x, id: 'b' + ++n }); return 'b' + n; },
      bookDrop: async id => { books = books.filter(x => x.id !== id); inBook = inBook.filter(x => x.book_id !== id); },
      bookPut: async (book_id, ids, on) => { inBook = inBook.filter(x => !(x.book_id === book_id && ids.includes(x.recipe_id))); if (on) for (const recipe_id of ids) inBook.push({ book_id, recipe_id }); },
      diarySave: async x => { const o = x.id && diary.find(y => y.id === x.id); if (o) Object.assign(o, x); else diary.push({ note: '', ...x, id: 'y' + ++n }); },
      diaryDrop: async id => { diary = diary.filter(x => x.id !== id); },
      vote: async (recipe_id, on) => { votes = votes.filter(x => !(x.recipe_id === recipe_id && x.user_id === 'a')); if (on) votes.push({ recipe_id, user_id: 'a' }); },
      foodSave: async xs => { nutrition = nutrition.filter(x => !xs.some(y => y.recipe_id === x.recipe_id)).concat(xs); },
      shopSave: async x => { shops.push({ ...x, id: 'h' + ++n }); }, shopDrop: async id => { shops = shops.filter(x => x.id !== id); },
      foodPhoto: async (key, photo_path) => { foods = foods.filter(x => x.key !== key); if (photo_path) foods.push({ key, photo_path }); },
      votesClear: async ids => { votes = votes.filter(x => !ids.includes(x.recipe_id)); },
      usualSave: async xs => { for (const x of xs) usuals = usuals.filter(y => y.key !== x.key).concat(x); },
      usualDrop: async key => { usuals = usuals.filter(y => y.key !== key); },
      ahSave: async xs => { for (const x of [].concat(xs)) ah = ah.filter(y => y.key !== x.key).concat(x); },
      buySave: async xs => { for (const x of xs) buyAt = buyAt.filter(y => y.key !== x.key).concat(x); },
      ahDrop: async key => { ah = ah.filter(y => y.key !== key); },
      save: async (r, id) => {
        if (id) { const x = recipes.find(y => y.id === id); Object.assign(x, copy(pick(r))); return id; }
        const x = { ...mk('', null, 4, null, [], []), ...copy(pick(r)) }; recipes.push(x); return x.id;
      },
      remove: async id => { recipes.splice(recipes.findIndex(x => x.id === id), 1); },
      rate: async (id, stars) => { ratings = ratings.filter(x => !(x.recipe_id === id && x.user_id === 'a')); if (stars) ratings.push({ recipe_id: id, user_id: 'a', stars }); },
      learn: async xs => { for (const x of xs) { const o = names.find(y => y.en === x.en); if (o) Object.assign(o, x); else names.push({ grp: '', same_as: '', ...x }); } },
      stockSave: async x => { const o = x.id && stock.find(y => y.id === x.id); if (o) Object.assign(o, x); else stock.push({ nl: '', brand: '', grp: 'Other', status: 'in', note: '', counts: '', swap: '', frozen: false, ...x, id: 's' + ++n }); },
      planSave: async (recipe_id, servings) => { const o = plan.find(x => x.recipe_id === recipe_id); if (o) o.servings = servings; else plan.push({ recipe_id, servings }); },
      planDrop: async ids => { plan = plan.filter(x => !ids.includes(x.recipe_id)); },
      groceriesSave: async xs => { for (const x of xs) { const o = groceries.find(y => y.key === x.key); if (o) Object.assign(o, x); else groceries.push({ en: '', nl: '', grp: 'Other', amount: '', wanted: false, done: false, hidden: false, ...x }); } },
      groceriesDrop: async keys => { groceries = groceries.filter(x => !keys.includes(x.key)); },
      stockDrop: async id => { stock = stock.filter(x => x.id !== id); },
      addPhoto: async f => { const p = 'p' + ++n; photos.set(p, URL.createObjectURL(await shrink(f))); return p; },
      dropPhoto: async () => {}, photoUrls: async ps => Object.fromEntries(ps.map(p => [p, photos.get(p) || (cfg.demoPhotos || {})[p] || '']))
    };
  }

  function cloud() {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    const Off = window.Offline, NONET = 'No internet connection. Try again when you are online.';
    const ok = ({ data, error }) => { if (error && Off.isNet(error) && !/edge function/i.test(error.message)) throw Object.assign(new Error(NONET), { net: true }); if (error) throw new Error(/schema cache|relation .* does not exist|column .* does not exist|null value in column "servings"/i.test(error.message) ? 'The database needs the update from Claude first (the SQL file in the chat).' : error.message); return data; };
    async function all(table, order) { // Supabase returns at most 1000 rows per request
      const out = [];
      for (let i = 0; ; i += 1000) {
        let q = sb.from(table).select('*'); for (const o of order) q = q.order(o);
        const rows = ok(await q.range(i, i + 999)); out.push(...rows); if (rows.length < 1000) return out;
      }
    }
    const maybe = (table, order) => all(table, order).catch(e => { if (/update from Claude/.test(e.message)) return null; throw e; }); // null: the table is not there yet
    async function fetchLists() { const [stock, plan, groceries, ah, usuals, meals, books, inBook, diary, votes, foods, shops, nutrition, buyAt] = await Promise.all([maybe('stock', ['en', 'id']), maybe('plan', ['created_at', 'recipe_id']), maybe('groceries', ['key']), maybe('ah_products', ['key']), maybe('usuals', ['key']), maybe('meals', ['day', 'created_at']), maybe('books', ['name', 'id']), maybe('book_recipes', ['book_id', 'created_at']), maybe('diary', ['made_on', 'id']), maybe('votes', ['recipe_id', 'user_id']), maybe('ingredient_photos', ['key']), maybe('shop_links', ['key', 'created_at']), maybe('nutrition', ['recipe_id']), maybe('buy_at', ['key'])]); return { stock, plan: groceries && plan, groceries, ah, usuals, meals, books, inBook, diary, votes, foods, shops, nutrition, buyAt }; }
    // ---------- without internet ----------
    // Changes to the grocery list wait here until they have arrived, in order.
    let ops = [], chain = Promise.resolve(), last = null; try { ops = JSON.parse(localStorage.getItem('recipes-waiting')) || []; } catch (e) { /* no storage */ }
    const keepOps = () => { try { localStorage.setItem('recipes-waiting', JSON.stringify(ops)); } catch (e) { /* no storage */ } };
    const net = on => { s.offline = !on; if (s.tell) s.tell(ops.length); };
    const flush = () => chain = chain.catch(() => {}).then(async () => {
      while (ops.length) {
        const o = ops[0];
        try {
          const { data: who } = await Off.within(sb.auth.getSession(), 10000); if (!who || !who.session) throw Object.assign(new Error(NONET), { net: true }); // never send it without a sign-in
          ok(await Off.within(o.row ? sb.from('groceries').upsert(o.row) : sb.from('groceries').delete().in('key', o.keys), 10000)); }
        catch (e) { if (e.net) { net(false); throw e; } ops.shift(); keepOps(); throw e; }
        ops.shift(); keepOps(); net(true);
      }
    });
    async function change(xs) { ops.push(...xs); keepOps(); const p = flush(); if (s.offline || navigator.onLine === false) { p.catch(() => {}); net(false); return; } try { await p; } catch (e) { if (!e.net) throw e; } }
    function waiting(rows) { // the list as it will be once the waiting changes have arrived
      if (!rows || !ops.length) return rows; let out = rows.map(x => ({ ...x }));
      for (const o of ops) { if (!o.row) { out = out.filter(x => !o.keys.includes(x.key)); continue; } const at = out.find(x => x.key === o.row.key); if (at) Object.assign(at, o.row); else out.push({ en: '', nl: '', grp: 'Other', amount: '', wanted: false, done: false, hidden: false, ...o.row }); }
      return out;
    }
    const remember = d => { last = { ...(last || {}), ...d }; if (last.recipes) Off.set('recipes', { me: s.me, at: Date.now(), d: last }); };
    const s = {
      demo: false, me: null, offline: false, tell: null, down: () => net(false),
      saved: async () => { const me = Off.uid(cfg.supabaseUrl), x = me && await Off.get('recipes'); if (!x || x.me !== me || !x.d.recipes) return null; s.me = me; last = x.d; return { d: { ...x.d, groceries: waiting(x.d.groceries) }, photos: await Off.get('recipe-photos') || {} }; },
      sync: async () => { if (ops.length) await flush().catch(e => { if (!e.net) console.error(e); }); },
      watch: fn => { let t = null; const c = sb.channel('kitchen'); for (const table of ['groceries', 'plan', 'stock', 'meals']) c.on('postgres_changes', { event: '*', schema: 'public', table }, () => { clearTimeout(t); t = setTimeout(fn, 350); }); c.subscribe(x => { s.live = x === 'SUBSCRIBED'; }); },
      session: async () => { const { session } = ok(await sb.auth.getSession()); s.me = session ? session.user.id : null; if (session && window.FamilyApps) window.FamilyApps.sync(sb); return !!session; },
      signIn: async (email, password) => { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error && /invalid login/i.test(r.error.message)) throw new Error('The email or password is not right.'); ok(r); await s.session(); },
      signOut: async () => { await s.sync(); ops = []; keepOps(); last = null; await Off.clear(); ok(await sb.auth.signOut({ scope: 'local' })); s.me = null; if (window.FamilyApps) window.FamilyApps.forget(); },
      password: async password => { ok(await sb.auth.updateUser({ password })); },
      load: async () => {
        try {
          const [members, recipes, ratings, names, lists] = await Off.within(Promise.all([all('members', ['sort', 'user_id']), all('recipes', ['id']), all('ratings', ['recipe_id', 'user_id']), all('ingredient_names', ['en']), fetchLists()]), 30000);
          const d = { members, recipes, ratings, names, ...lists }; net(true); remember(d); return { ...d, groceries: waiting(d.groceries) };
        } catch (e) { if (!e.net || !last || !last.recipes) throw e; net(false); return structuredClone({ ...last, groceries: waiting(last.groceries) }); }
      },
      loadLists: async () => {
        try { const d = await Off.within(fetchLists(), 10000); net(true); remember(d); if (ops.length) flush().catch(() => {}); return { ...d, groceries: waiting(d.groceries) }; }
        catch (e) { if (!e.net || !last || last.groceries === undefined) throw e; net(false); const { members, recipes, ratings, names, ...d } = last; return structuredClone({ ...d, groceries: waiting(d.groceries) }); }
      },
      mealSave: async ({ id, ...x }) => { ok(id ? await sb.from('meals').update(x).eq('id', id) : await sb.from('meals').insert(x)); },
      mealDrop: async id => { ok(await sb.from('meals').delete().eq('id', id)); },
      bookSave: async ({ id, ...x }) => id ? (ok(await sb.from('books').update(x).eq('id', id)), id) : ok(await sb.from('books').insert(x).select('id').single()).id,
      bookDrop: async id => { ok(await sb.from('books').delete().eq('id', id)); },
      bookPut: async (book_id, ids, on) => { if (ids.length) ok(on ? await sb.from('book_recipes').upsert(ids.map(recipe_id => ({ book_id, recipe_id })), { ignoreDuplicates: true }) : await sb.from('book_recipes').delete().eq('book_id', book_id).in('recipe_id', ids)); },
      diarySave: async ({ id, ...x }) => { ok(id ? await sb.from('diary').update(x).eq('id', id) : await sb.from('diary').insert(x)); },
      diaryDrop: async id => { ok(await sb.from('diary').delete().eq('id', id)); },
      vote: async (recipe_id, on) => { ok(on ? await sb.from('votes').upsert({ recipe_id, user_id: s.me }, { ignoreDuplicates: true }) : await sb.from('votes').delete().eq('recipe_id', recipe_id).eq('user_id', s.me)); },
      foodSave: async xs => { ok(await sb.from('nutrition').upsert(xs.map(x => ({ ...x, updated_at: new Date().toISOString() })))); },
      shopSave: async x => { ok(await sb.from('shop_links').upsert(x, { onConflict: 'key,url' })); },
      shopDrop: async id => { ok(await sb.from('shop_links').delete().eq('id', id)); },
      foodPhoto: async (key, photo_path) => { ok(photo_path ? await sb.from('ingredient_photos').upsert({ key, photo_path }) : await sb.from('ingredient_photos').delete().eq('key', key)); },
      votesClear: async ids => { if (ids.length) ok(await sb.from('votes').delete().in('recipe_id', ids)); },
      usualSave: async xs => { if (xs.length) ok(await sb.from('usuals').upsert(xs)); },
      usualDrop: async key => { ok(await sb.from('usuals').delete().eq('key', key)); },
      ahSave: async x => { ok(await sb.from('ah_products').upsert(x)); },
      buySave: async xs => { if (xs.length) ok(await sb.from('buy_at').upsert(xs)); },
      ahDrop: async key => { ok(await sb.from('ah_products').delete().eq('key', key)); },
      planSave: async (recipe_id, servings) => { ok(await sb.from('plan').upsert({ recipe_id, servings })); },
      planDrop: async ids => { if (ids.length) ok(await sb.from('plan').delete().in('recipe_id', ids)); },
      groceriesSave: xs => change(xs.map(row => ({ row }))),
      groceriesDrop: keys => { const xs = []; for (let i = 0; i < keys.length; i += 50) xs.push({ keys: keys.slice(i, i + 50) }); return change(xs); },
      save: async (r, id) => ok(id ? await sb.from('recipes').update(pick(r)).eq('id', id).select('id').single() : await sb.from('recipes').insert(pick(r)).select('id').single()).id,
      remove: async id => { ok(await sb.from('recipes').delete().eq('id', id)); },
      rate: async (id, stars) => { ok(stars ? await sb.from('ratings').upsert({ recipe_id: id, user_id: s.me, stars }) : await sb.from('ratings').delete().eq('recipe_id', id).eq('user_id', s.me)); },
      learn: async xs => { if (xs.length) ok(await sb.from('ingredient_names').upsert(xs)); },
      stockSave: async ({ id, en, nl, brand, grp, status, note, counts, swap, frozen, best_before, pack, packs }) => {
        const x = Object.fromEntries(Object.entries({ en, nl, brand, grp, status, note, counts, swap, frozen, best_before, pack, packs }).filter(e => e[1] !== undefined));
        const { data, error } = id ? await sb.from('stock').update(x).eq('id', id).select('id') : await sb.from('stock').insert(x).select('id');
        if (error && error.code === '23505') throw new Error('This name is already on the list.');
        if (!ok({ data, error }).length) throw new Error('This item was removed on the other phone.');
      },
      stockDrop: async id => { ok(await sb.from('stock').delete().eq('id', id)); },
      addPhoto: async f => { const p = crypto.randomUUID() + '.jpg'; const b = await shrink(f); ok(await sb.storage.from('photos').upload(p, b, { contentType: 'image/jpeg', cacheControl: '31536000' })); await window.Photos.add(sb, p, b).catch(e => console.warn('Only the original', e)); return p; },
      // The better copies of older photos, made on this device. The originals stay.
      betterPhotos: (ps, step, stopped) => window.Photos.all(sb, ps, {}, step, stopped),
      dropPhoto: async p => { ok(await sb.storage.from('photos').remove([p, window.Photos.hd(p)])); },
      photoUrls: async ps => {
        const out = {}; if (s.offline) return await Off.get('recipe-photos') || out;
        Object.assign(out, (await window.Photos.links(sb, ps)).out);
        if (ps.length > 1) Off.set('recipe-photos', out); return out;
      },
      oven: async body => { const { data, error } = await sb.functions.invoke('oven', { body }); if (error) { const gone = error.context && error.context.status === 404, e = new Error(gone ? 'The oven link is not set up in Supabase yet.' : /failed to send/i.test(error.message) ? 'The oven part in Supabase could not be reached. Check your connection, and that the function is named oven.' : error.message); e.net = !gone; throw e; } if (data.error) throw new Error(data.error); return data; },
      fetchPage: async url => { const d = ok(await sb.functions.invoke('fetch-page', { body: { url } })); if (d.error) throw new Error(d.error); return d; },
      readRecipe: async body => { const d = ok(await sb.functions.invoke('fetch-page', { body })); if (d.error) throw new Error(d.error); return d.recipe; },
      readVideo: async file => { // the video goes as it is, not as text
        const type = /quicktime|mov/i.test(file.type) || /\.mov$/i.test(file.name || '') ? 'video/quicktime' : /webm|3gpp/i.test(file.type) ? file.type.split(';')[0] : 'video/mp4';
        const d = ok(await sb.functions.invoke('fetch-page', { body: new Blob([file], { type }), headers: { 'Content-Type': type } })); if (d.error) throw new Error(/^The website could not be reached/.test(d.error) ? 'Reading videos needs the update in Supabase first (the function fetch-page in the chat).' : d.error); return d.recipe;
      },
      ai: async body => { const d = ok(await sb.functions.invoke('fetch-page', { body })); if (d.error) throw new Error(/^This file cannot be read/.test(d.error) ? 'Google AI needs its update in Supabase first (the function fetch-page in the chat).' : d.error); return d; },
      fetchImage: async url => { const d = ok(await sb.functions.invoke('fetch-page', { body: { url } })); if (!(d instanceof Blob)) throw new Error(d.error || 'No picture'); return d; }
    };
    return s;
  }

  // ---------- OneNote (Microsoft Graph, read only) ----------
  const G = 'https://graph.microsoft.com/v1.0', SCOPES = ['Notes.Read'];
  let msal = null, account = null;
  const onenote = {
    ready: () => !!cfg.microsoftClientId,
    account: () => account && account.username,
    async start() { // finishes a sign-in when Microsoft sends the person back
      if (!cfg.microsoftClientId) return false;
      msal = new window.msal.PublicClientApplication({
        auth: { clientId: cfg.microsoftClientId, authority: 'https://login.microsoftonline.com/consumers', redirectUri: location.origin + location.pathname, navigateToLoginRequestUrl: false },
        cache: { cacheLocation: 'localStorage' }
      });
      await msal.initialize();
      const back = await msal.handleRedirectPromise();
      account = back ? back.account : msal.getAllAccounts()[0] || null;
      return !!back;
    },
    signIn: () => msal.loginRedirect({ scopes: SCOPES, prompt: 'select_account' }),
    async signOut() { await msal.clearCache(); account = null; },
    async token() {
      try { return (await msal.acquireTokenSilent({ scopes: SCOPES, account })).accessToken; }
      catch (e) { if (e instanceof window.msal.InteractionRequiredAuthError) { await msal.acquireTokenRedirect({ scopes: SCOPES, account }); return new Promise(() => {}); } throw e; }
    },
    async get(url) {
      const u = new URL(url);
      if (u.origin !== 'https://graph.microsoft.com') throw new Error('Unexpected address from OneNote.'); // never send the token elsewhere
      for (let i = 0; ; i++) {
        const r = await fetch(u, { headers: { Authorization: 'Bearer ' + await onenote.token() } });
        if (r.ok) return r;
        if ((r.status === 429 || r.status >= 500) && i < 4) { await new Promise(ok => setTimeout(ok, 1000 * Math.min(30, +r.headers.get('Retry-After') || 2 ** i))); continue; }
        throw new Error(r.status === 429 ? 'OneNote is busy. Try again in a few minutes.' : 'OneNote answered with error ' + r.status + '.');
      }
    },
    async list(url) { const out = []; while (url) { const j = await (await onenote.get(url)).json(); out.push(...j.value); url = j['@odata.nextLink']; } return out; },
    async sections() {
      const xs = await onenote.list(G + '/me/onenote/sections?$select=id,displayName&$expand=parentNotebook($select=displayName)&$top=100');
      return xs.map(x => ({ id: x.id, name: (x.parentNotebook ? x.parentNotebook.displayName + ' / ' : '') + x.displayName })).sort((a, b) => a.name.localeCompare(b.name));
    },
    pages: id => onenote.list(G + '/me/onenote/sections/' + encodeURIComponent(id) + '/pages?$select=id,title&$orderby=title&$top=100'),
    content: async id => (await onenote.get(G + '/me/onenote/pages/' + encodeURIComponent(id) + '/content')).text(),
    image: async url => (await onenote.get(url)).blob()
  };

  window.Store = cfg.supabaseUrl ? cloud() : demo();
  window.Store.shrink = shrink;
  window.OneNote = onenote;
})();
