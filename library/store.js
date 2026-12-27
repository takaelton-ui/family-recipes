// Where the library is kept: the family's Supabase project, with the same sign-in as the recipes.
window.LibraryStore = (function () {
  'use strict';
  const cfg = window.APP_CONFIG, sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  const NEED = 'The library has no place in the database yet. Run library-setup.sql in Supabase first.';
  const ok = ({ data, error }) => { if (error) throw Object.assign(new Error(/schema cache|does not exist/i.test(error.message) ? NEED : /row-level security|permission denied/i.test(error.message) ? 'This account may not change the library.' : /fetch|network|load failed/i.test(error.message) ? 'Check your connection and try again.' : error.message), { need: /schema cache|does not exist/i.test(error.message) }); return data; };
  async function all(table, order) { // Supabase returns at most 1000 rows per request
    const out = [];
    for (let i = 0; ; i += 1000) { let q = sb.from(table).select('*'); for (const o of order) q = q.order(o); const rows = ok(await q.range(i, i + 999)); out.push(...rows); if (rows.length < 1000) return out; }
  }
  // Names in the app and names of the columns, where they differ.
  const COL = { kind: 'kind', title: 'title', authors: 'authors', series: 'series', seriesNo: 'series_no', publisher: 'publisher', year: 'year', isbn: 'isbn', language: 'language', genre: 'genre', pages: 'pages', minP: 'min_players', maxP: 'max_players', mins: 'minutes', age: 'age', cover: 'cover_url', summary: 'summary', summaryFrom: 'summary_from', reviews: 'reviews', shelf: 'shelf_id', owner: 'owner_id', want: 'wish', notes: 'notes', loan: 'loan', loans: 'loans', played: 'played', added: 'added', thesis: 'thesis', game: 'game' };
  // A photo reader from before the fifth photo takes four: the last two then travel side by side in one picture.
  const four = async l => { const im = await Promise.all(l.slice(3, 5).map(async d => createImageBitmap(await (await fetch('data:image/jpeg;base64,' + d)).blob()))), k = Math.min(1, 3000 / (im[0].width + im[1].width)), c = document.createElement('canvas'); c.width = Math.round((im[0].width + im[1].width) * k); c.height = Math.round(Math.max(im[0].height, im[1].height) * k); let x = 0; for (const i of im) { c.getContext('2d').drawImage(i, x, 0, i.width * k, i.height * k); x += i.width * k; } return [...l.slice(0, 3), c.toDataURL('image/jpeg', .88).split(',')[1]]; };
  const row = x => Object.fromEntries(Object.entries(COL).filter(([k]) => x[k] !== undefined && !(s.older && /^summary/.test(k)) && !(s.noReviews && k === 'reviews') && !(s.noTheses && k === 'thesis') && !(s.noGames && k === 'game')).map(([k, c]) => [c, (k === 'shelf' || k === 'owner') && !x[k] ? null : x[k]]));
  const item = (r, marks) => ({ id: r.id, ...Object.fromEntries(Object.entries(COL).map(([k, c]) => [k, r[c] ?? (k === 'loan' ? null : k === 'thesis' || k === 'game' ? {} : '')])), ideas: Array.isArray(r.ideas) ? r.ideas : [], readers: marks[r.id] || {} });
  // Your own cover photos are private, so each needs a link that works for a day.
  const links = {}, late = {}, soft = new Set(); // soft: covers without a sharpened copy yet
  async function sign(covers) {
    const want = [...new Set(covers.filter(c => c.startsWith('photo:')).map(c => c.slice(6)))].filter(p => !(late[p] > Date.now()));
    if (!want.length) return; try { const { out, better } = await window.Photos.links(sb, want); for (const p in out) { links['photo:' + p] = out[p]; late[p] = Date.now() + 80000000; if (!better.has(p)) soft.add(p); } } catch (e) { console.warn(e); }
  }
  async function picture(file) {
    const url = URL.createObjectURL(file);
    try { return await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That photo could not be opened.')); i.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  function sheet(img, max) { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height); return c; }
  // Straightens the cover: the four corners in the photo become the corners of the picture. Colours are left as they are.
  function flatten(src, corners, max = 1500) {
    const p = corners.map(([x, y]) => [x * src.width, y * src.height]), far = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
    let W = Math.max(far(0, 1), far(3, 2)), H = Math.max(far(0, 3), far(1, 2)); const k = Math.min(1, max / Math.max(W, H)); W = Math.max(40, Math.round(W * k)); H = Math.max(40, Math.round(H * k));
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p, dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
    const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den, a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    const w = src.width, S = src.getContext('2d').getImageData(0, 0, w, src.height).data, out = document.createElement('canvas'); out.width = W; out.height = H;
    const ctx = out.getContext('2d'), I = ctx.createImageData(W, H), D = I.data, mx = w - 1.001, my = src.height - 1.001;
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
      const u = (x + 0.5) / W, v = (y + 0.5) / H, q = g * u + h * v + 1, X = Math.min(mx, Math.max(0, (a * u + b * v + x0) / q)), Y = Math.min(my, Math.max(0, (d * u + e * v + y0) / q)), i = X | 0, j = Y | 0, fx = X - i, fy = Y - j, n = (j * w + i) * 4, m = n + w * 4;
      for (let c = 0; c < 3; c++) D[o + c] = (S[n + c] * (1 - fx) + S[n + 4 + c] * fx) * (1 - fy) + (S[m + c] * (1 - fx) + S[m + 4 + c] * fx) * fy;
      D[o + 3] = 255;
    }
    ctx.putImageData(I, 0, 0); return out;
  }
  const good = c => { // four corners in order, around a reasonable part of the photo
    if (!Array.isArray(c) || c.length !== 4 || c.some(([x, y]) => !(x >= 0 && x <= 1 && y >= 0 && y <= 1))) return false;
    const area = c.reduce((n, [x, y], i) => n + x * c[(i + 1) % 4][1] - c[(i + 1) % 4][0] * y, 0) / 2, turns = c.map(([x, y], i) => { const [a, b] = c[(i + 1) % 4], [d, e] = c[(i + 2) % 4]; return (a - x) * (e - b) - (b - y) * (d - a) > 0; });
    return area > 0.08 && turns.every(Boolean);
  };
  async function findCorners(canvas) {
    const small = document.createElement('canvas'), k = Math.min(1, 1400 / Math.max(canvas.width, canvas.height)); small.width = Math.round(canvas.width * k); small.height = Math.round(canvas.height * k); small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    try {
      const { data: d } = await Promise.race([sb.functions.invoke('library', { body: { edges: small.toDataURL('image/jpeg', 0.85).split(',')[1] } }), new Promise(ok => setTimeout(ok, 30000, {}))]); if (!d) return null;
      const n = d.corners || (d.box && [d.box[0], d.box[1], d.box[0], d.box[3], d.box[2], d.box[3], d.box[2], d.box[1]]); if (!n || n.length !== 8) return null;
      const c = [0, 2, 4, 6].map(i => [n[i + 1] / 1000, n[i] / 1000]); return good(c) ? c : null;
    } catch { return null; }
  }
  async function ask(body, whole) {
    const { data, error } = await sb.functions.invoke('library', { body });
    if (error) { const s = error.context && error.context.status; throw new Error(s === 404 || (!s && navigator.onLine) ? 'The photo reader is not set up yet. Add the "library" function in Supabase.' : s === 401 || s === 403 ? 'Please sign in again.' : 'Reading did not work. Check your connection and try again.'); }
    if (data.error) throw new Error(data.error);
    if (whole) return data;
    return (data.items || []).map(x => ({ ...x, full: !!data.full }));
  }
  const Off = window.Offline;
  const s = {
    me: null, older: false, noReviews: false, noTheses: false, noGames: false, noQuotes: false, noIdeas: false, noTools: false, offline: false,
    saved: async () => { const me = Off.uid(cfg.supabaseUrl), x = me && await Off.get('library'); if (!x || x.me !== me) return null; s.me = me; s.noGames = x.d.noGames !== false; s.noQuotes = x.d.noQuotes !== false; s.noIdeas = x.d.noIdeas !== false; s.noTools = !x.d.tools; Object.assign(links, x.links); return x.d; },
    session: async () => { const { session } = ok(await sb.auth.getSession()); s.me = session ? session.user.id : null; if (session && window.FamilyApps) window.FamilyApps.sync(sb); return !!session; },
    signIn: async (email, password) => { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error && /invalid login/i.test(r.error.message)) throw new Error('The email or password is not right.'); ok(r); await s.session(); },
    signOut: async () => { await Off.clear(); ok(await sb.auth.signOut({ scope: 'local' })); s.me = null; if (window.FamilyApps) window.FamilyApps.forget(); },
    load: async () => {
      try { const d = await Off.within(s.fetch(), 30000); s.offline = false; Off.say(''); if (d.people.length) Off.set('library', { me: s.me, d, links: { ...links } }); return d; }
      catch (e) { if (Off.isNet(e) || /Check your connection/.test(e.message)) { s.offline = true; if (await Off.get('library')) Off.say('No internet. You see the saved copy.'); } throw e; }
    },
    fetch: async () => {
      const who = await sb.rpc('library_people'), members = who.error ? /library_people/.test(who.error.message) ? await all('members', ['sort', 'user_id']) : ok(who) : who.data;
      if (!members.some(m => m.user_id === s.me)) return { people: [], shelves: [], books: [], authors: {}, tools: null };
      const maybe = (t, o) => all(t, o).catch(e => { if (e.need) return null; throw e; });
      const [shelves, items, marks, authors, rounds, quotes, tp, ti, tj, tn] = await Promise.all([all('library_shelves', ['sort', 'id']), all('library_items', ['added', 'id']), all('library_marks', ['item_id', 'user_id']), all('library_authors', ['name']).catch(e => { if (e.need) return null; throw e; }), all('library_rounds', ['day', 'id']).catch(e => { if (e.need) return null; throw e; }), all('library_quotes', ['at', 'id']).catch(e => { if (e.need) return null; throw e; }), maybe('tool_places', ['sort', 'id']), maybe('tool_items', ['name', 'id']), maybe('tool_projects', ['sort', 'id']), maybe('tool_needs', ['sort', 'id'])]);
      s.noTools = !(tp && ti && tj && tn); // 021_tools.sql has not been run yet
      const here = l => l.filter(x => !x.removed_at), tools = s.noTools ? null : { places: here(tp), items: here(ti), projects: here(tj), needs: here(tn) };
      s.noQuotes = !quotes; // library-highlights.sql has not been run yet
      s.noReviews = items.length > 0 && !('reviews' in items[0]); // library-reviews.sql has not been run yet
      s.noIdeas = items.length > 0 && !('ideas' in items[0]); // library-key-ideas.sql has not been run yet
      s.noTheses = items.length > 0 && !('thesis' in items[0]); // library-theses.sql has not been run yet
      s.noGames = !rounds || (items.length > 0 && !('game' in items[0])); // library-games.sql has not been run yet
      s.older = !authors; // the database update for summaries and authors has not been run yet
      await sign([...items.filter(x => !x.removed_at).map(x => x.cover_url), ...(tools ? [...tools.items, ...tools.places].flatMap(x => (x.photos || []).map(p => 'photo:' + p)) : [])]);
      const by = {}; for (const m of marks) (by[m.item_id] ||= {})[m.user_id] = { s: m.status, r: m.stars };
      return { tools, people: members.map(m => ({ id: m.user_id, name: m.name })), shelves: shelves.filter(x => !x.removed_at).map(x => ({ id: x.id, name: x.name })), books: items.filter(x => !x.removed_at).map(x => item(x, by)), authors: Object.fromEntries((authors || []).map(a => [a.name, { about: a.about, from: a.about_from, url: a.about_url }])), noQuotes: s.noQuotes, noIdeas: s.noIdeas, quotes: (quotes || []).filter(q => !q.removed_at).map(q => ({ id: q.id, item: q.item_id, text: q.quote, page: q.page, note: q.note, by: q.by_id || '', at: q.at })), rounds: (rounds || []).filter(r => !r.removed_at).map(r => ({ id: r.id, item: r.item_id, unit: r.unit, name: r.name, day: r.day, who: r.who || [], note: r.note, at: r.at })), noGames: s.noGames };
    },
    add: async xs => { for (let i = 0; i < xs.length; i += 200) ok(await sb.from('library_items').upsert(xs.slice(i, i + 200).map(x => ({ id: x.id, ...row(x) })))); },
    change: async (id, x) => { if (!ok(await sb.from('library_items').update(row(x)).eq('id', id).select('id')).length) throw new Error('This item is no longer there.'); },
    hide: async (id, on) => { ok(await sb.from('library_items').update({ removed_at: on ? new Date().toISOString() : null }).eq('id', id)); },
    mark: async (item_id, m) => { ok(await sb.from('library_marks').upsert({ item_id, user_id: s.me, status: m.s || '', stars: m.r || 0 })); },
    shelf: async x => { ok(await sb.from('library_shelves').upsert({ id: x.id, name: x.name, sort: x.sort || 0, removed_at: null })); },
    hideShelf: async id => { ok(await sb.from('library_shelves').update({ removed_at: new Date().toISOString() }).eq('id', id)); },
    coverLink: c => c.startsWith('photo:') ? links[c] || '' : c,
    // Your photo becomes the cover, straightened and without the table around it. Resolves with the corners too, so you can correct them.
    addCover: async (file, corners) => {
      const src = sheet(await picture(file), 2600), c = corners || await findCorners(src), pic = c ? flatten(src, c) : sheet(await picture(file), 1500);
      const blob = await new Promise((ok, no) => pic.toBlob(b => b ? ok(b) : no(new Error('That photo could not be saved.')), 'image/jpeg', 0.92));
      const p = crypto.randomUUID() + '.jpg'; ok(await sb.storage.from('photos').upload(p, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })); await window.Photos.add(sb, p, blob, { flat: .6 }).catch(e => console.warn('Only the original', e)); await sign(['photo:' + p]); soft.delete(p);
      return { cover: 'photo:' + p, corners: c };
    },
    // Sharpens our own cover photos that have no better copy yet. The originals stay.
    sharpen: async () => { const ps = [...soft]; soft.clear(); if (!ps.length || s.offline) return false; const r = await window.Photos.all(sb, ps, { flat: .6 }, () => {}, () => false); for (const p of ps) delete late[p]; await sign(ps.map(p => 'photo:' + p)); soft.clear(); return r.done > r.bad; },
    good, online: x => ask({ online: x }, true),
    author: async (name, a) => { if (s.older) return; ok(await sb.from('library_authors').upsert({ name, about: a.about || '', about_from: a.from || '', about_url: a.url || '' })); },
    // Without a place for reviews in the database they stay part of the text, so nothing is lost.
    readPhoto: async images => (await ask({ images })).map(x => s.noReviews && x.reviews ? { ...x, summary: [x.summary, x.reviews].filter(Boolean).join('\n\n'), reviews: '' } : x),
    // The new photo reader knows theses. The older one reads at least the title, author and ISBN.
    readThesis: async images => { try { return (await ask({ thesis: images }))[0] || {}; } catch (e) { if (!/cannot be read. Try another/.test(e.message)) throw e; s.oldReader = true; const x = (await ask({ images })).filter(x => x.kind !== 'game'), one = x[0] || {}; for (const y of x) for (const k in y) one[k] ||= y[k]; return one; } },
    addRound: async r => { ok(await sb.from('library_rounds').upsert({ id: r.id, item_id: r.item, unit: r.unit || '', name: r.name, day: r.day, who: r.who, note: r.note || '' })); },
    hideRound: async (id, on) => { ok(await sb.from('library_rounds').update({ removed_at: on ? new Date().toISOString() : null }).eq('id', id)); },
    writeIdeas: async (images, title) => await ask({ ideas: images, title }),
    setIdeas: async (id, ideas) => { ok(await sb.from('library_items').update({ ideas }).eq('id', id)); },
    readPage: async images => (await ask({ page: images })).map(p => ({ page: String(p.page || ''), text: String(p.text || ''), marked: Array.isArray(p.marked) ? p.marked.map(String) : [] })),
    addQuote: async q => { ok(await sb.from('library_quotes').upsert({ id: q.id, item_id: q.item, quote: q.text, page: q.page || '', note: q.note || '', by_id: s.me })); },
    changeQuote: async q => { ok(await sb.from('library_quotes').update({ quote: q.text, page: q.page || '', note: q.note || '' }).eq('id', q.id)); },
    hideQuote: async (id, on) => { ok(await sb.from('library_quotes').update({ removed_at: on ? new Date().toISOString() : null }).eq('id', id)); },
    // The new photo reader knows game boxes. The older one reads at least the name, players and age.
    readBox: async images => { if (images.length > 4) { try { return (await ask({ box: images }))[0] || {}; } catch (e) { if (!/cannot be read. Try another/.test(e.message)) throw e; images = await four(images); } } try { return (await ask({ box: images }))[0] || {}; } catch (e) { if (!/cannot be read. Try another/.test(e.message)) throw e; s.oldReader = true; const l = (await ask({ images })).filter(x => x.kind === 'game'), one = l[0] || {}; for (const y of l) for (const k in y) one[k] ||= y[k]; return { title: one.title, publisher: one.publisher, minP: one.minP, maxP: one.maxP, mins: one.mins, age: one.age, summary: one.summary }; } },
    // Tools and accessories: t is places, items, projects or needs.
    tool: {
      add: async (t, rows) => { ok(await sb.from('tool_' + t).upsert(rows)); },
      change: async (t, id, x) => { if (!ok(await sb.from('tool_' + t).update(x).eq('id', id).select('id')).length) throw new Error('This is no longer there.'); },
      hide: async (t, id, on) => { ok(await sb.from('tool_' + t).update({ removed_at: on ? new Date().toISOString() : null }).eq('id', id)); },
      // Keeps a photo and gives back its name. box: only this part of it, as [top, left, bottom, right] from 0 to 1000.
      photo: async (file, box) => {
        let c = sheet(await picture(file), box ? 2600 : 1600);
        if (box) { const [t, l, b, r] = box, m = 25, x = Math.max(0, l - m) / 1000 * c.width, y = Math.max(0, t - m) / 1000 * c.height, w = Math.min(1000, r + m) / 1000 * c.width - x, h = Math.min(1000, b + m) / 1000 * c.height - y, d = document.createElement('canvas'), k = Math.min(1, 1200 / Math.max(w, h)); d.width = Math.max(1, Math.round(w * k)); d.height = Math.max(1, Math.round(h * k)); d.getContext('2d').drawImage(c, x, y, w, h, 0, 0, d.width, d.height); c = d; }
        const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('That photo could not be saved.')), 'image/jpeg', 0.88)), p = crypto.randomUUID() + '.jpg';
        ok(await sb.storage.from('photos').upload(p, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })); await sign(['photo:' + p]); soft.delete(p); return p;
      },
      link: p => links['photo:' + p] || '',
      read: (images, needs) => ask({ tools: images, needs }), job: (job, have) => ask({ job, have })
    },
    findThesis: async x => { try { return (await ask({ findThesis: x }, true)); } catch (e) { if (/cannot be read. Try another/.test(e.message)) { s.oldReader = true; return {}; } return { why: e.message }; } },
    split: async text => (await ask({ split: text }))[0], readList: (text, kind) => ask({ text, kind }), readGame: game => ask({ game })
  };
  return s;
})();

// Book details, covers, summaries and authors from Open Library, and authors also from Wikipedia. No key is needed.
// Google Books is only asked when Open Library does not have the book: without a key it often refuses.
window.BookSearch = (function () {
  'use strict';
  const plain = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const KINDS = [[/juvenile|children/i, 'Children'], [/fiction|novel/i, 'Fiction'], [/biograph|memoir/i, 'Biography'], [/relig|bible|christian|theolog/i, 'Religion'], [/self.help|personal growth/i, 'Personal growth'], [/business|econom|management|leadership/i, 'Business'], [/cook/i, 'Cooking'], [/history/i, 'History'], [/computer|science|technolog|mathemat|engineer/i, 'Science and technology'], [/health|medic|fitness/i, 'Health'], [/travel/i, 'Travel'], [/\bart\b|arts|music|photograph|design/i, 'Arts'], [/language/i, 'Language'], [/reference/i, 'Reference']];
  const genre = list => (KINDS.find(([re]) => (list || []).some(x => re.test(x))) || [0, ''])[1];
  const lang = c => { const t = ({ eng: 'en', dut: 'nl', nld: 'nl', ger: 'de', fre: 'fr', spa: 'es', sna: 'sn' })[c] || c; try { return t && t.length === 2 ? new Intl.DisplayNames(['en'], { type: 'language' }).of(t) : ''; } catch { return ''; } };
  // null: could not be reached. {}: reached, but not there.
  async function get(url) { try { const r = await fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined }); return r.ok ? await r.json() : r.status === 404 ? {} : null; } catch { return null; } }
  const OFF = 'The book catalogue could not be reached. Try again later.';
  const tidy = v => { const d = new DOMParser().parseFromString(String((v && v.value) || v || '').replace(/<br\s*\/?>|<\/p>/gi, '\n'), 'text/html'); return d.body.textContent.replace(/\r/g, '').replace(/\[([^\]]+)\]\([^)]*\)|\[([^\]]+)\]\[\d+\]/g, '$1$2').replace(/\n\s*\[\d+\]:.*$/gm, '').split(/\n-{4,}|\n\(\[source/i)[0].replace(/\*\*|__/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 3900); };
  const google = v => { const i = v.volumeInfo || {}; return { title: [i.title, i.subtitle].filter(Boolean).join(': '), authors: (i.authors || []).join(', '), publisher: i.publisher || '', year: (/^\d{4}/.exec(i.publishedDate || '') || [''])[0], pages: i.pageCount || 0, language: lang(i.language), genre: genre(i.categories), cover: ((i.imageLinks || {}).thumbnail || '').replace(/^http:/, 'https:').replace('&edge=curl', ''), summary: tidy(i.description), summaryFrom: i.description ? 'Google Books' : '' }; };
  const open = d => ({ work: d.key, first: d.first_publish_year || 0, title: [d.title, d.subtitle].filter(Boolean).join(': '), authors: (d.author_name || []).slice(0, 4).join(', '), publisher: '', year: '', pages: d.number_of_pages_median || 0, language: (d.language || []).length === 1 ? lang(d.language[0]) : '', genre: genre(d.subject), cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '' });
  const F = 'key,title,subtitle,author_name,number_of_pages_median,language,subject,cover_i,first_publish_year';
  function same(a, title, authors) {
    const t = plain(title), u = plain(a.title), main = plain(title.split(':')[0]), un = plain(a.title.split(':')[0]);
    if (!u || !(u === t || un === main || (main.length > 11 && u.startsWith(main + ' ')) || (un.length > 11 && t.startsWith(un + ' ')))) return false;
    const w = plain(authors).split(' ').filter(x => x.length > 2), y = plain(a.authors).split(' ');
    return w.length ? w.some(x => y.includes(x)) : u === t;
  }
  async function full(b) { if (!b) return null; const { work, first, ...x } = b; if (work) { const w = await get('https://openlibrary.org' + work + '.json'); x.summary = tidy(w && w.description); x.summaryFrom = x.summary ? 'Open Library' : ''; } return x; }
  // PhD theses: OpenAlex knows most of them by DOI or title, Crossref has the basics. Neither needs a key.
  const doi = v => ((/10\.\d{4,9}\/[^\s"<>]+/.exec(String(v || '')) || [''])[0]).replace(/[).,;]+$/, '');
  const PICK = 'id,doi,title,publication_year,language,authorships,open_access,locations,keywords,primary_topic,abstract_inverted_index,type';
  const unfold = inv => { const w = []; for (const k in inv || {}) for (const i of inv[k]) if (i < 5000) w[i] = k; return w.filter(Boolean).join(' ').replace(/^(abstract|summary)[:.\s]+/i, '').trim(); };
  const degree = d => { const a = (d.authorships || [])[0] || {}, inst = (a.institutions || [])[0], raw = a.raw_affiliation_strings || [], uni = (inst && inst.display_name) || raw.find(x => /universit|hochschule|école/i.test(x)) || '', free = (d.locations || []).map(l => l.pdf_url).find(Boolean) || (d.open_access || {}).oa_url || '';
    return { title: d.title || '', authors: (a.author || {}).display_name || '', year: String(d.publication_year || ''), language: lang(d.language), summary: unfold(d.abstract_inverted_index), summaryFrom: d.abstract_inverted_index ? 'the abstract' : '',
      thesis: { uni, group: raw.find(x => x !== uni && /group|department|chair|faculty|school|institute|laborator|centre|center|vakgroep|afdeling/i.test(x) && x.length < 120) || '', doi: doi(d.doi), link: /^https:/.test(free) ? free : '', field: ((d.primary_topic || {}).field || {}).display_name || '', topics: [...(d.keywords || [])].sort((x, y) => y.score - x.score).slice(0, 5).map(k => k.display_name).join(', ') } }; };
  return {
    doi,
    // { title, authors, year, language, summary, thesis: {...} }, or null when no register has it.
    async thesis(b) {
      const n = doi(b.doi); let seen = false;
      if (n) {
        const d = await get(`https://api.openalex.org/works/doi:${encodeURIComponent(n)}?select=${PICK}`); if (d) seen = true; if (d && d.title) return degree(d);
        const c = await get('https://api.crossref.org/works/' + encodeURIComponent(n)), m = c && c.message; if (c) seen = true;
        if (m && m.title && m.title[0]) { const a = (m.author || [])[0] || {}; return { title: m.title[0], authors: [a.given, a.family].filter(Boolean).join(' '), year: String((((m.approved || m.issued || {})['date-parts'] || [[]])[0] || [])[0] || ''), language: lang(m.language), summary: '', summaryFrom: '', thesis: { uni: ((m.institution || [])[0] || {}).name || m.publisher || '', doi: n } }; }
      }
      const words = String(b.title || '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
      if (words.length > 5) { const o = await get(`https://api.openalex.org/works?filter=title.search:${encodeURIComponent(words)},type:dissertation&per-page=5&select=${PICK}`); if (o) seen = true; const hit = ((o && o.results) || []).map(degree).find(x => same(x, b.title, b.authors)); if (hit) return hit; }
      if (!seen) throw new Error('The thesis register could not be reached. Try again later.');
      return null;
    },
    async isbn(n) {
      const o = await get(`https://openlibrary.org/search.json?limit=1&fields=${F}&isbn=${n}`), d = o && (o.docs || [])[0];
      if (d) return { ...await full(open(d)), isbn: n };
      const g = await get('https://www.googleapis.com/books/v1/volumes?maxResults=1&q=isbn:' + n), v = g && (g.items || [])[0];
      if (!o && !v) throw new Error(OFF);
      return v ? { ...google(v), isbn: n } : null;
    },
    async title(title, authors) { // the edition can differ, so no ISBN is taken from this
      const main = title.split(':')[0], who = (authors || '').split(',')[0].replace(/\(.*?\)/g, '').trim();
      const o = await get(`https://openlibrary.org/search.json?limit=10&fields=${F}&title=${encodeURIComponent(main)}${who ? '&author=' + encodeURIComponent(who.split(' ').pop()) : ''}`), hits = ((o && o.docs) || []).map(open).filter(x => same(x, title, authors));
      const exact = hits.filter(x => plain(x.title.split(':')[0]) === plain(main)), best = exact.find(x => x.cover) || hits.find(x => x.cover) || hits[0];
      if (best) return full(best);
      const g = await get('https://www.googleapis.com/books/v1/volumes?maxResults=8&q=' + encodeURIComponent(`intitle:"${main}"` + (who ? ` inauthor:"${who}"` : ''))), more = ((g && g.items) || []).map(google).filter(x => same(x, title, authors));
      if (!o && !more.length) throw new Error(OFF);
      return more.find(x => x.cover) || more[0] || null;
    },
    // Everything about the edition you have: { publisher, year, pages, isbn, language, cover, summary }, only what was found.
    // sure is false when the exact edition could not be told apart.
    async details(b, web) {
      const out = { sure: true }, put = x => { for (const k of ['publisher', 'year', 'pages', 'isbn', 'language', 'cover', 'summary', 'summaryFrom', 'series']) if (x[k] && !out[k]) out[k] = x[k]; }, has = k => b[k] || out[k];
      const year = v => (/\b(1[5-9]|20)\d\d\b/.exec(v || '') || [''])[0], edition = e => ({ publisher: [...(e.publishers || [])].sort((x, y) => y.length - x.length)[0] || '', year: year(e.publish_date), pages: e.number_of_pages || 0, isbn: (e.isbn_13 || [])[0] || (e.isbn_10 || [])[0] || '', language: lang(((e.languages || [])[0] || { key: '' }).key.slice(-3)), cover: (e.covers || [])[0] > 0 ? `https://covers.openlibrary.org/b/id/${e.covers[0]}-L.jpg` : '', summary: tidy(e.description), summaryFrom: e.description ? 'Open Library' : '' });
      let work = '', seen = false, first = 0;
      const search = async () => { const main = b.title.split(':')[0], who = (b.authors || '').split(',')[0].replace(/\(.*?\)/g, '').trim(), o = await get(`https://openlibrary.org/search.json?limit=10&fields=${F}&title=${encodeURIComponent(main)}${who ? '&author=' + encodeURIComponent(who.split(' ').pop()) : ''}`), hits = ((o && o.docs) || []).map(open).filter(x => same(x, b.title, b.authors)); return { o, main, hits }; };
      const oldest = hits => Math.min(...hits.map(x => x.first).filter(y => y >= 1930 && y <= new Date().getFullYear())); // the year a book first came out; classics and Bibles have no useful one
      if (b.isbn) { const e = await get(`https://openlibrary.org/isbn/${b.isbn}.json`); if (e) seen = true; if (e && e.title) { put({ ...edition(e), isbn: '' }); work = ((e.works || [])[0] || {}).key || ''; } }
      if (!work) {
        const { o, main, hits } = await search(); if (o) seen = true; first = oldest(hits);
        const hit = hits.find(x => plain(x.title.split(':')[0]) === plain(main) && x.cover) || hits.find(x => x.cover) || hits[0];
        if (hit) { work = hit.work; if (!b.isbn) {
          const E = await get('https://openlibrary.org' + work + '/editions.json?limit=200'), pub = plain(b.publisher).split(' ')[0], fits = ((E && E.entries) || []).map(edition).filter(e => (!pub || plain(e.publisher).includes(pub)) && (!b.language || !e.language || e.language === b.language) && (!b.year || !e.year || e.year === b.year));
          const codes = new Set(fits.map(e => e.isbn).filter(Boolean)); if (pub && codes.size === 1) for (const e of fits) put({ ...e, cover: '' });
          const years = new Set(fits.map(e => e.year).filter(Boolean)); if (pub && years.size === 1) put({ year: [...years][0] }); // every edition of this publisher is from the same year
        } put({ cover: hit.cover }); }
      }
      if (work) { const w = await get('https://openlibrary.org' + work + '.json'); if (w && w.description) put({ summary: tidy(w.description), summaryFrom: 'Open Library' }); }
      const lacks = () => ['publisher', 'year', 'pages', 'isbn'].filter(k => !has(k));
      if (web && (lacks().length || !out.summary)) {
        let r = {}; try { r = await web({ title: b.title, authors: b.authors, isbn: b.isbn || out.isbn || '', publisher: b.publisher || out.publisher || '', language: b.language, notes: b.notes, kind: b.kind, need: lacks().length ? 'yes' : '' }); seen = true; } catch (e) { out.why = e.message; }
        if (r.why) out.why = r.why;
        const known = b.isbn || out.isbn, v = (r.volumes || []).map(google).find(x => same(x, b.title, b.authors)); if (v) put(known ? v : { summary: v.summary, summaryFrom: v.summaryFrom, cover: v.cover });
        if (r.details && lacks().length) { const d = r.details; if (!known) out.sure = false; put({ publisher: String(d.publisher || '').slice(0, 200), year: year(String(d.year || '')), pages: Math.max(0, Math.min(9999, parseInt(d.pages) || 0)), isbn: String(d.isbn || '').replace(/[^0-9X]/g, ''), language: String(d.language || '').slice(0, 40), series: String(d.series || '').slice(0, 200) }); }
      }
      if (!has('year') && b.authors) { if (!first) first = oldest((await search()).hits); if (Number.isFinite(first)) { out.year = String(first); out.first = true; } }
      if (!seen) throw new Error(OFF);
      return out;
    },
    // Many people share a name, so a page only counts when it is tied to one of this person's books.
    // null: could not be checked now. An empty answer: nothing certain was found.
    async author(name, titles) {
      const mains = titles.map(t => t.split(':')[0]), last = plain(name).split(' ').pop();
      const o = await get(`https://openlibrary.org/search.json?limit=5&fields=title,author_name,author_key&title=${encodeURIComponent(mains[0])}&author=${encodeURIComponent(last)}`);
      for (const d of (o && o.docs) || []) {
        const i = (d.author_name || []).findIndex(x => plain(x).split(' ').pop() === last && plain(x)[0] === plain(name)[0]); if (i < 0 || !same({ title: d.title, authors: name }, titles[0], name)) continue;
        const key = d.author_key[i], a = await get(`https://openlibrary.org/authors/${key}.json`), about = tidy(a && a.bio);
        if (about.length > 40 && /^[\x00-\u024f\u2010-\u2027\s]+$/.test(about)) return { about, from: 'Open Library', url: 'https://openlibrary.org/authors/' + key };
        break;
      }
      const w = await get(`https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=extracts|info&inprop=url&explaintext=1&titles=${encodeURIComponent(name)}`);
      if (!o || !w) return null;
      const p = ((w.query || {}).pages || [])[0] || {}, text = p.extract || '', all = ' ' + plain(text) + ' ';
      if (mains.some(t => plain(t).length > 5 && all.includes(' ' + plain(t) + ' '))) return { about: text.split(/\n+==/)[0].trim().slice(0, 3900), from: 'Wikipedia', url: p.fullurl || '' };
      return { about: '', from: '', url: '' };
    }
  };
})();
