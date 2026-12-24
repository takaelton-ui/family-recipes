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
  const COL = { kind: 'kind', title: 'title', authors: 'authors', series: 'series', seriesNo: 'series_no', publisher: 'publisher', year: 'year', isbn: 'isbn', language: 'language', genre: 'genre', pages: 'pages', minP: 'min_players', maxP: 'max_players', mins: 'minutes', age: 'age', cover: 'cover_url', shelf: 'shelf_id', owner: 'owner_id', want: 'wish', notes: 'notes', loan: 'loan', loans: 'loans', played: 'played', added: 'added' };
  const row = x => Object.fromEntries(Object.entries(COL).filter(([k]) => x[k] !== undefined).map(([k, c]) => [c, (k === 'shelf' || k === 'owner') && !x[k] ? null : x[k]]));
  const item = (r, marks) => ({ id: r.id, ...Object.fromEntries(Object.entries(COL).map(([k, c]) => [k, r[c] ?? (k === 'loan' ? null : '')])), readers: marks[r.id] || {} });
  async function ask(body) {
    const { data, error } = await sb.functions.invoke('library', { body });
    if (error) { const s = error.context && error.context.status; throw new Error(s === 404 || (!s && navigator.onLine) ? 'The photo reader is not set up yet. Add the "library" function in Supabase.' : s === 401 || s === 403 ? 'Please sign in again.' : 'Reading did not work. Check your connection and try again.'); }
    if (data.error) throw new Error(data.error);
    return data.items || [];
  }
  const s = {
    me: null,
    session: async () => { const { session } = ok(await sb.auth.getSession()); s.me = session ? session.user.id : null; return !!session; },
    signIn: async (email, password) => { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error && /invalid login/i.test(r.error.message)) throw new Error('The email or password is not right.'); ok(r); await s.session(); },
    signOut: async () => { ok(await sb.auth.signOut({ scope: 'local' })); s.me = null; },
    load: async () => {
      const members = await all('members', ['sort', 'user_id']);
      if (!members.some(m => m.user_id === s.me)) return { people: [], shelves: [], books: [] };
      const [shelves, items, marks] = await Promise.all([all('library_shelves', ['sort', 'id']), all('library_items', ['added', 'id']), all('library_marks', ['item_id', 'user_id'])]);
      const by = {}; for (const m of marks) (by[m.item_id] ||= {})[m.user_id] = { s: m.status, r: m.stars };
      return { people: members.map(m => ({ id: m.user_id, name: m.name })), shelves: shelves.filter(x => !x.removed_at).map(x => ({ id: x.id, name: x.name })), books: items.filter(x => !x.removed_at).map(x => item(x, by)) };
    },
    add: async xs => { for (let i = 0; i < xs.length; i += 200) ok(await sb.from('library_items').upsert(xs.slice(i, i + 200).map(x => ({ id: x.id, ...row(x) })))); },
    change: async (id, x) => { if (!ok(await sb.from('library_items').update(row(x)).eq('id', id).select('id')).length) throw new Error('This item is no longer there.'); },
    hide: async (id, on) => { ok(await sb.from('library_items').update({ removed_at: on ? new Date().toISOString() : null }).eq('id', id)); },
    mark: async (item_id, m) => { ok(await sb.from('library_marks').upsert({ item_id, user_id: s.me, status: m.s || '', stars: m.r || 0 })); },
    shelf: async x => { ok(await sb.from('library_shelves').upsert({ id: x.id, name: x.name, sort: x.sort || 0, removed_at: null })); },
    hideShelf: async id => { ok(await sb.from('library_shelves').update({ removed_at: new Date().toISOString() }).eq('id', id)); },
    readPhoto: images => ask({ images }), readList: (text, kind) => ask({ text, kind }), readGame: game => ask({ game })
  };
  return s;
})();

// Book details and covers from Google Books, and otherwise from Open Library. No key is needed.
window.BookSearch = (function () {
  'use strict';
  const plain = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const KINDS = [[/juvenile|children/i, 'Children'], [/fiction|novel/i, 'Fiction'], [/biograph|memoir/i, 'Biography'], [/relig|bible|christian|theolog/i, 'Religion'], [/self.help|personal growth/i, 'Personal growth'], [/business|econom|management|leadership/i, 'Business'], [/cook/i, 'Cooking'], [/history/i, 'History'], [/computer|science|technolog|mathemat|engineer/i, 'Science and technology'], [/health|medic|fitness/i, 'Health'], [/travel/i, 'Travel'], [/\bart\b|arts|music|photograph|design/i, 'Arts'], [/language/i, 'Language'], [/reference/i, 'Reference']];
  const genre = list => (KINDS.find(([re]) => (list || []).some(x => re.test(x))) || [0, ''])[1];
  const lang = c => { const t = ({ eng: 'en', dut: 'nl', nld: 'nl', ger: 'de', fre: 'fr', spa: 'es', sna: 'sn' })[c] || c; try { return t && t.length === 2 ? new Intl.DisplayNames(['en'], { type: 'language' }).of(t) : ''; } catch { return ''; } };
  async function get(url) { try { const r = await fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined }); return r.ok ? await r.json() : null; } catch { return null; } }
  const google = v => { const i = v.volumeInfo || {}, id = (i.industryIdentifiers || []).find(x => x.type === 'ISBN_13'); return { title: [i.title, i.subtitle].filter(Boolean).join(': '), authors: (i.authors || []).join(', '), publisher: i.publisher || '', year: (/^\d{4}/.exec(i.publishedDate || '') || [''])[0], pages: i.pageCount || 0, language: lang(i.language), genre: genre(i.categories), isbn: id ? id.identifier : '', cover: ((i.imageLinks || {}).thumbnail || '').replace(/^http:/, 'https:').replace('&edge=curl', '') }; };
  const open = d => ({ title: [d.title, d.subtitle].filter(Boolean).join(': '), authors: (d.author_name || []).slice(0, 4).join(', '), publisher: '', year: '', pages: d.number_of_pages_median || 0, language: (d.language || []).length === 1 ? lang(d.language[0]) : '', genre: genre(d.subject), isbn: '', cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '' });
  const F = 'title,subtitle,author_name,number_of_pages_median,language,subject,cover_i';
  function same(a, title, authors) {
    const t = plain(title), u = plain(a.title), main = plain(title.split(':')[0]), un = plain(a.title.split(':')[0]);
    if (!u || !(u === t || un === main || (main.length > 11 && u.startsWith(main)) || (un.length > 11 && t.startsWith(un)))) return false;
    const w = plain(authors).split(' ').filter(x => x.length > 2), y = plain(a.authors).split(' ');
    return w.length ? w.some(x => y.includes(x)) : u === t;
  }
  return {
    async isbn(n) {
      const g = await get('https://www.googleapis.com/books/v1/volumes?maxResults=1&q=isbn:' + n), a = g && g.items && google(g.items[0]);
      if (a && a.title && a.cover) return { ...a, isbn: n };
      const o = await get(`https://openlibrary.org/search.json?limit=1&fields=${F}&isbn=${n}`), b = o && o.docs && o.docs[0] && open(o.docs[0]);
      if (!g && !o) throw new Error('The book search could not be reached. Try again later.');
      if (a && a.title) return { ...a, isbn: n, cover: b ? b.cover : '' };
      return b && b.title ? { ...b, isbn: n } : null;
    },
    async title(title, authors) { // the edition can differ, so no ISBN is taken from this
      const main = title.split(':')[0], who = (authors || '').split(',')[0];
      const g = await get('https://www.googleapis.com/books/v1/volumes?maxResults=8&q=' + encodeURIComponent(`intitle:"${main}"` + (who ? ` inauthor:"${who}"` : ''))), hits = ((g && g.items) || []).map(google).filter(x => same(x, title, authors));
      let a = hits.find(x => x.cover) || hits[0];
      if (!a || !a.cover) {
        const o = await get(`https://openlibrary.org/search.json?limit=8&fields=${F}&title=${encodeURIComponent(main)}${who ? '&author=' + encodeURIComponent(who) : ''}`), more = ((o && o.docs) || []).map(open).filter(x => same(x, title, authors)), b = more.find(x => x.cover) || more[0];
        if (!g && !o) throw new Error('The book search could not be reached. Try again later.');
        a = a ? { ...a, cover: b ? b.cover : '' } : b;
      }
      return a ? { ...a, isbn: '' } : null;
    }
  };
})();
