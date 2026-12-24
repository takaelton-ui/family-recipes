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
  const COL = { kind: 'kind', title: 'title', authors: 'authors', series: 'series', seriesNo: 'series_no', publisher: 'publisher', year: 'year', isbn: 'isbn', language: 'language', genre: 'genre', pages: 'pages', minP: 'min_players', maxP: 'max_players', mins: 'minutes', age: 'age', cover: 'cover_url', summary: 'summary', summaryFrom: 'summary_from', shelf: 'shelf_id', owner: 'owner_id', want: 'wish', notes: 'notes', loan: 'loan', loans: 'loans', played: 'played', added: 'added' };
  const row = x => Object.fromEntries(Object.entries(COL).filter(([k]) => x[k] !== undefined && !(s.older && /^summary/.test(k))).map(([k, c]) => [c, (k === 'shelf' || k === 'owner') && !x[k] ? null : x[k]]));
  const item = (r, marks) => ({ id: r.id, ...Object.fromEntries(Object.entries(COL).map(([k, c]) => [k, r[c] ?? (k === 'loan' ? null : '')])), readers: marks[r.id] || {} });
  // Your own cover photos are private, so each needs a link that works for a day.
  const links = {}, late = {};
  async function sign(covers) {
    const want = [...new Set(covers.filter(c => c.startsWith('photo:')).map(c => c.slice(6)))].filter(p => !(late[p] > Date.now()));
    for (let i = 0; i < want.length; i += 200) { const { data } = await sb.storage.from('photos').createSignedUrls(want.slice(i, i + 200), 86400); for (const x of data || []) if (x.signedUrl) { links['photo:' + x.path] = x.signedUrl; late[x.path] = Date.now() + 80000000; } }
  }
  async function shrink(file, max, box) { // box: top, left, bottom, right in thousandths
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That photo could not be opened.')); i.src = url; });
      const W = img.naturalWidth / 1000, H = img.naturalHeight / 1000, [t, l, b, r] = box || [0, 0, 1000, 1000], w = (r - l) * W, h = (b - t) * H, k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(img, l * W, t * H, w, h, 0, 0, c.width, c.height);
      return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('That photo could not be saved.')), 'image/jpeg', 0.82));
    } finally { URL.revokeObjectURL(url); }
  }
  async function ask(body) {
    const { data, error } = await sb.functions.invoke('library', { body });
    if (error) { const s = error.context && error.context.status; throw new Error(s === 404 || (!s && navigator.onLine) ? 'The photo reader is not set up yet. Add the "library" function in Supabase.' : s === 401 || s === 403 ? 'Please sign in again.' : 'Reading did not work. Check your connection and try again.'); }
    if (data.error) throw new Error(data.error);
    return data.items || [];
  }
  const s = {
    me: null, older: false,
    session: async () => { const { session } = ok(await sb.auth.getSession()); s.me = session ? session.user.id : null; return !!session; },
    signIn: async (email, password) => { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error && /invalid login/i.test(r.error.message)) throw new Error('The email or password is not right.'); ok(r); await s.session(); },
    signOut: async () => { ok(await sb.auth.signOut({ scope: 'local' })); s.me = null; },
    load: async () => {
      const members = await all('members', ['sort', 'user_id']);
      if (!members.some(m => m.user_id === s.me)) return { people: [], shelves: [], books: [], authors: {} };
      const [shelves, items, marks, authors] = await Promise.all([all('library_shelves', ['sort', 'id']), all('library_items', ['added', 'id']), all('library_marks', ['item_id', 'user_id']), all('library_authors', ['name']).catch(e => { if (e.need) return null; throw e; })]);
      s.older = !authors; // the database update for summaries and authors has not been run yet
      await sign(items.filter(x => !x.removed_at).map(x => x.cover_url));
      const by = {}; for (const m of marks) (by[m.item_id] ||= {})[m.user_id] = { s: m.status, r: m.stars };
      return { people: members.map(m => ({ id: m.user_id, name: m.name })), shelves: shelves.filter(x => !x.removed_at).map(x => ({ id: x.id, name: x.name })), books: items.filter(x => !x.removed_at).map(x => item(x, by)), authors: Object.fromEntries((authors || []).map(a => [a.name, { about: a.about, from: a.about_from, url: a.about_url }])) };
    },
    add: async xs => { for (let i = 0; i < xs.length; i += 200) ok(await sb.from('library_items').upsert(xs.slice(i, i + 200).map(x => ({ id: x.id, ...row(x) })))); },
    change: async (id, x) => { if (!ok(await sb.from('library_items').update(row(x)).eq('id', id).select('id')).length) throw new Error('This item is no longer there.'); },
    hide: async (id, on) => { ok(await sb.from('library_items').update({ removed_at: on ? new Date().toISOString() : null }).eq('id', id)); },
    mark: async (item_id, m) => { ok(await sb.from('library_marks').upsert({ item_id, user_id: s.me, status: m.s || '', stars: m.r || 0 })); },
    shelf: async x => { ok(await sb.from('library_shelves').upsert({ id: x.id, name: x.name, sort: x.sort || 0, removed_at: null })); },
    hideShelf: async id => { ok(await sb.from('library_shelves').update({ removed_at: new Date().toISOString() }).eq('id', id)); },
    coverLink: c => c.startsWith('photo:') ? links[c] || '' : c,
    // Your photo becomes the cover. Google AI finds the edges, so the table around the book is cut off; without it the whole photo is used.
    addCover: async file => {
      let pic = await shrink(file, 1600);
      try {
        const data = await new Promise(done => { const f = new FileReader(); f.onload = () => done(f.result.split(',')[1]); f.readAsDataURL(pic); });
        const { data: d } = await Promise.race([sb.functions.invoke('library', { body: { edges: data } }), new Promise(ok => setTimeout(ok, 25000, {}))]), b = d && d.box; // no answer in time: keep the whole photo
        if (b && b.every(n => n >= 0 && n <= 1000) && b[2] - b[0] > 250 && b[3] - b[1] > 200) pic = await shrink(pic, 1000, b); else pic = await shrink(pic, 1000);
      } catch { pic = await shrink(pic, 1000); }
      const p = crypto.randomUUID() + '.jpg'; ok(await sb.storage.from('photos').upload(p, pic, { contentType: 'image/jpeg', cacheControl: '31536000' })); await sign(['photo:' + p]); return 'photo:' + p;
    },
    author: async (name, a) => { if (s.older) return; ok(await sb.from('library_authors').upsert({ name, about: a.about || '', about_from: a.from || '', about_url: a.url || '' })); },
    readPhoto: images => ask({ images }), readList: (text, kind) => ask({ text, kind }), readGame: game => ask({ game })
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
  const open = d => ({ work: d.key, title: [d.title, d.subtitle].filter(Boolean).join(': '), authors: (d.author_name || []).slice(0, 4).join(', '), publisher: '', year: '', pages: d.number_of_pages_median || 0, language: (d.language || []).length === 1 ? lang(d.language[0]) : '', genre: genre(d.subject), cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '' });
  const F = 'key,title,subtitle,author_name,number_of_pages_median,language,subject,cover_i';
  function same(a, title, authors) {
    const t = plain(title), u = plain(a.title), main = plain(title.split(':')[0]), un = plain(a.title.split(':')[0]);
    if (!u || !(u === t || un === main || (main.length > 11 && u.startsWith(main + ' ')) || (un.length > 11 && t.startsWith(un + ' ')))) return false;
    const w = plain(authors).split(' ').filter(x => x.length > 2), y = plain(a.authors).split(' ');
    return w.length ? w.some(x => y.includes(x)) : u === t;
  }
  async function full(b) { if (!b) return null; const { work, ...x } = b; if (work) { const w = await get('https://openlibrary.org' + work + '.json'); x.summary = tidy(w && w.description); x.summaryFrom = x.summary ? 'Open Library' : ''; } return x; }
  return {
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
      if (mains.some(t => plain(t).length > 5 && all.includes(' ' + plain(t) + ' '))) return { about: text.split(/\n+==/)[0].trim().slice(0, 1200), from: 'Wikipedia', url: p.fullurl || '' };
      return { about: '', from: '', url: '' };
    }
  };
})();
