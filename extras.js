// Videos that start and stop at each step, nutrition per portion, posts from social media, and shops for special ingredients.
(function () {
  'use strict';
  const YT = 'https://www.youtube-nocookie.com', Web = window.RecipeWeb;
  const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
  const seconds = t => { const m = String(t || '').trim().match(/^(?:(\d{1,2}):)?(\d{1,3})[:.](\d{2})(?:\.\d+)?$/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : /^\d{1,5}$/.test(String(t || '').trim()) ? +t : null; };
  const span = t => { const [a, b] = String(t || '').split(/\s*(?:-|–|to)\s*/).map(seconds); return a != null && b != null && b > a ? { from: a, to: b } : a != null && b == null ? { from: a } : {}; };
  const clip = s => ({ ...(Number.isInteger(s.from) && s.from >= 0 ? { from: s.from } : {}), ...(Number.isInteger(s.to) && s.to > (s.from || 0) ? { to: s.to } : {}) }); // the times of a step, when they make sense
  const timed = r => !!Web.youtube(r.video_url) && r.steps.some(s => Number.isInteger(s.from));

  // ---------- the player: talks to YouTube's own frame, so changing step does not load it again ----------
  let P = null;
  const cmd = (func, ...args) => { if (P && P.frame.contentWindow) P.frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), YT); };
  addEventListener('message', e => {
    if (!P || e.origin !== YT || e.source !== P.frame.contentWindow) return; let d; try { d = JSON.parse(e.data); } catch (x) { return; }
    P.live = true; const i = d && d.info; if (!i || typeof i !== 'object') return;
    if (typeof i.playerState === 'number') P.state = i.playerState;
    if (typeof i.currentTime !== 'number') return; P.t = i.currentTime; if (P.onTime) P.onTime(P.t);
    if (P.jump != null) { if (Math.abs(P.t - P.jump) < 3) P.jump = null; else return; } // an old time from before the jump
    if (P.to && P.t >= P.to) { cmd('pauseVideo'); P.to = null; if (P.onStop) P.onStop(); }
  });
  function mount(box, id, c, more) {
    const f = document.createElement('iframe'), from = Math.floor(c.from || 0);
    f.src = YT + '/embed/' + id + '?enablejsapi=1&origin=' + encodeURIComponent(location.origin) + '&autoplay=1&playsinline=1&rel=0' + (from ? '&start=' + from : '');
    f.title = 'Recipe video'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    box.replaceChildren(f); const me = P = { frame: f, id, to: c.to || null, t: from, state: -1, jump: null, ...more };
    let n = 0; const hello = () => { if (P !== me || me.live || !f.isConnected || n++ > 40) return; f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); setTimeout(hello, 500); };
    f.addEventListener('load', hello);
  }
  const playing = id => P && P.frame.isConnected && P.id === id;
  function jump(c) { P.jump = c.from || 0; P.to = c.to || null; cmd('seekTo', c.from || 0, true); cmd('playVideo'); }

  // ---------- links from social media ----------
  const social = link => { let h; try { h = new URL(link).hostname; } catch (e) { return ''; } return /(^|\.)instagram\.com$/.test(h) ? 'Instagram' : /(^|\.)tiktok\.com$/.test(h) ? 'TikTok' : /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/.test(h) ? 'Facebook' : /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/.test(h) ? 'Pinterest' : /(^|\.)threads\.(net|com)$/.test(h) ? 'Threads' : ''; };
  function post(page) { // the text and picture that the post itself offers for link previews
    if (page.post) return { text: page.post.text, image: page.post.image, link: '' };
    const d = new DOMParser().parseFromString(page.html || '', 'text/html'), g = k => { const m = d.querySelector(`meta[property="og:${k}"],meta[name="${k}"]`); return m ? (m.getAttribute('content') || '').trim() : ''; };
    let text = g('description').replace(/^[\d.,KM]+ likes?, [\d.,KM]+ comments? - .{1,90}?: ?/i, '').replace(/^["“]|["”]\.?\s*$/g, ''); const title = g('title').replace(/^.{1,80} on Instagram: ?/i, '').replace(/^["“]|["”]\.?\s*$/g, '');
    if (title.length > text.length) text = title;
    if (/^(log ?in|create an account|see posts, photos)/i.test(text)) text = '';
    const out = (page.html || '').match(/"link":"(https?:[^"]{8,500})"/), link = out ? out[1].replace(/\\u002F/gi, '/').replace(/\\\//g, '/') : '';
    return { text, image: /^https?:/.test(g('image')) ? g('image') : '', link: /pinterest|pinimg/i.test(link) ? '' : link };
  }

  // ---------- Word documents ----------
  // A .docx is a zip file. The text and the pictures are taken out on the phone itself.
  const isWord = f => /\.docx?$/i.test(f.name || '') || /msword|wordprocessingml/.test(f.type || '');
  async function word(file) {
    const bad = m => new Error(m), odd = 'This Word document could not be opened. Save it as PDF and try that.';
    if (file.size > 25e6) throw bad('This Word document is too large. Save it as PDF, or make the photos in it smaller.');
    const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer);
    if (b[0] === 0xD0 && b[1] === 0xCF) throw bad('This is an old .doc file, or it has a password. Open it in Word, save it as .docx or PDF, and try again.');
    let end = b.length - 22; while (end >= 0 && end > b.length - 66000 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0 || v.getUint32(end, true) !== 0x06054b50) throw bad(odd); if (!window.DecompressionStream) throw bad('This phone cannot open Word documents. Save it as PDF and try that.');
    const list = []; let at = v.getUint32(end + 16, true);
    for (let i = v.getUint16(end + 10, true); i > 0 && at + 46 <= b.length && v.getUint32(at, true) === 0x02014b50; i--) { const n = v.getUint16(at + 28, true); list.push({ name: new TextDecoder().decode(b.subarray(at + 46, at + 46 + n)), way: v.getUint16(at + 10, true), size: v.getUint32(at + 20, true), full: v.getUint32(at + 24, true), from: v.getUint32(at + 42, true) }); at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true); }
    const read = async e => {
      if (e.full > 40e6) throw bad(odd); const p = e.from + 30 + v.getUint16(e.from + 26, true) + v.getUint16(e.from + 28, true), part = b.subarray(p, p + e.size); if (!e.way) return part;
      const r = new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > 40e6) { r.cancel(); throw bad(odd); } out.push(value); } return new Uint8Array(await new Blob(out).arrayBuffer());
    };
    const main = list.find(e => e.name === 'word/document.xml'); if (!main) throw bad(odd);
    const xml = new DOMParser().parseFromString(new TextDecoder().decode(await read(main)), 'application/xml'); let text = '';
    const walk = n => { for (const c of n.childNodes) { const t = c.localName; if (t === 't') text += c.textContent; else if (t === 'tab') text += '\t'; else if (t === 'br' || t === 'cr') text += '\n'; else if (t === 'del' || t === 'Fallback' || t === 'instrText') continue; else { walk(c); if (t === 'p') text += c.parentNode.localName === 'tc' ? ' ' : '\n'; else if (t === 'tc') text += '\t'; else if (t === 'tr') text += '\n'; } } }; walk(xml);
    const pics = []; for (const e of list.filter(e => /^word\/media\/.+\.(jpe?g|png)$/i.test(e.name) && e.full > 15000).sort((x, y) => y.full - x.full).slice(0, 8)) pics.push(new Blob([await read(e)], { type: /png$/i.test(e.name) ? 'image/png' : 'image/jpeg' }));
    return { text: text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), pics };
  }

  // ---------- shops for what the supermarket may not have ----------
  const site = d => q => 'https://www.google.com/search?q=' + encodeURIComponent('site:' + d + ' ' + q);
  const TJIN = { name: "Tjin's Toko", about: 'Online, and a shop in Amsterdam', url: 'https://www.tjinstoko.eu/en/', find: site('tjinstoko.eu') }, AFRICA = { name: 'Africa Products Shop', about: 'Online', url: 'https://africaproducts.nl/en', find: site('africaproducts.nl') }, INDIA = { name: 'Little India', about: 'Online, also some African and Surinamese food', url: 'https://littleindiaeurope.nl/', find: site('littleindiaeurope.nl') };
  const map = q => ({ name: 'Near you', about: 'Look on the map for: ' + q, map: true, url: 'https://www.google.com/maps/search/' + encodeURIComponent(q) });
  const KINDS = [
    ['Asian', /lemongrass|pandan|(kaffir|makrut) lime|lime leaves|galangal|gochu|miso|mirin|\bsake\b|shaoxing|oyster sauce|fish sauce|dark soy|glutinous|glass noodle|palm sugar|sz?echuan|sichuan|five spice|thai seasoning|chinese broccoli|\bnori\b|rice paper|tamarind|shrimp paste|doubanjiang|black bean sauce|thai basil|star anise|kimchi|dashi|bonito|wonton|lap cheong/i, [{ name: 'Amazing Oriental', about: 'Large shops in many cities', url: 'https://amazingoriental.com', find: site('amazingoriental.com') }, TJIN, map('toko')]],
    ['South African', /boerewors|biltong|dro[eë]wors|chakalaka|peri[- ]?peri|mealie|maize meal|sadza|rooibos|mrs\.? ball|ouma rusk|robertsons|\bamasi\b|samp\b/i, [{ name: 'Die Spens', about: 'Online, and a shop in Amersfoort', url: 'https://www.diespens.nl/', find: site('diespens.nl') }, { name: 'The Lekker Store', about: 'Shop in Utrecht, and online', url: 'https://www.google.com/search?q=The+Lekker+Store+Utrecht' }, map('South African shop')]],
    ['African', /cassava|\byams?\b|plantain|fufu|egusi|palm oil|goat meat|scotch bonnet|ugali|garri|kapenta|matemba|\bteff\b|berbere|okra|cocoyam|pounded yam|bitter ?leaf|ogbono|maize flour/i, [AFRICA, INDIA, map('Afrikaanse winkel')]],
    ['Indian', /urad|fenugreek|methi|chaat|kashmiri|tandoori masala|chickpea flour|besan|\batta\b|asafoetida|\bhing\b|curry lea(f|ves)|paneer|black salt|amchur|\btoor\b|moong|\bpoha\b|\bghee\b|jaggery|black cardamom|sambar|\bidli\b/i, [INDIA, map('Indian supermarket')]],
    ['Mexican and Latin', /\bmasa\b|chipotle|ancho|guajillo|pasilla|tomatillo|epazote|achiote|hominy|poblano|tajin|black beans|corn husk|queso fresco|cotija|\bp\.?a\.?n\.? flour|dulce de leche/i, [TJIN, map('Latijns-Amerikaanse winkel')]],
    ['Middle Eastern', /sumac|za.?atar|baharat|aleppo|dukkah|pomegranate molasses|harissa|freekeh|rose ?water|orange blossom|ras el hanout|kataifi|mahleb|urfa|preserved lemon|halloumi|israeli couscous|labneh|barberr/i, [map('Turkse supermarkt'), map('Marokkaanse supermarkt')]],
    ['American', /liquid smoke|pumpkin puree|ranch dress|cajun|southwest|celery salt|corn syrup|graham cracker|pumpkin pie spice|cream of tartar|\bcrisco\b|\bbisquick\b/i, [TJIN, { name: "Kelly's Expat Shopping", about: 'Shops in several cities, British and American food', url: 'https://www.google.com/search?q=' + encodeURIComponent("Kelly's Expat Shopping") }]]
  ];
  const kindsOf = (...names) => { const t = names.filter(Boolean).join(' | '); return KINDS.filter(k => k[1].test(t)); };

  window.Extras = function (c) {
    const { S, db, ui, T, esc, $, icon, bar, go, again, top, toast, ask, lists, reload, time, factor, words, NEED_SQL, stepText, TONES } = c, NEED_AI = 'Google AI needs its update in Supabase first (the function fetch-page in the chat).';
    const find = id => db.recipes.find(r => r.id === id), secs = x => x.from != null ? clock(x.from) + (x.to ? ' to ' + clock(x.to) : '') : '';

    // ---------- video per step ----------
    const watch = (r, n) => { const x = r.steps[n], v = Web.youtube(r.video_url); if (!v || x.from == null) return ''; return S.demo ? `<a class="clip" href="https://www.youtube.com/watch?v=${v.id}&t=${x.from}" target="_blank" rel="noopener noreferrer">${icon('play')}Watch ${secs(x)}</a>` : `<button class="clip" data-do="clip" data-n="${n}">${icon('play')}Watch ${secs(x)}</button>`; };
    const tools = r => { if (!Web.youtube(r.video_url) || S.demo) return ''; return r.steps.length ? `<button class="link" data-do="clips">${timed(r) ? 'Change where each step starts and stops' : 'Let the video stop at each step'}</button>` : `<button class="btn second" data-do="vread">Read the recipe from the video</button>`; };
    const stage = r => { const n = Math.min(ui.step, r.steps.length - 1), v = Web.youtube(r.video_url); return S.demo ? watch(r, n) : `<div class="video" id="stage"><button data-do="clipgo" data-v="${v.id}"><span>${icon('play')}</span>${r.steps[n].from != null ? 'Play this step' : 'Play video'}</button></div><p class="stagebar" id="stagebar">${stageBar(r)}</p>`; };
    const stageBar = r => { const x = r.steps[Math.min(ui.step, r.steps.length - 1)]; return x.from != null ? `<button class="link" data-do="clipgo">${icon('play')}Play this step again</button><span>${secs(x)}</span>` : '<span>This step is not in the video.</span>'; };
    function onTurn(r) { // the step changed while cooking
      const b = $('#stagebar'); if (!b) return; b.innerHTML = stageBar(r); const x = r.steps[ui.step], v = Web.youtube(r.video_url);
      if (playing(v.id)) { if (x.from != null) jump(x); else cmd('pauseVideo'); } else { const t = $('#stage button'); if (t) t.lastChild.textContent = x.from != null ? 'Play this step' : 'Play video'; }
    }
    async function store(r, steps, msg) { await S.save({ ...r, steps }, r.id); await reload(); toast(msg); }
    const views = {}, acts = {}, forms = {};
    views.clips = ({ id }) => {
      const r = find(id); if (!r) return bar('Video per step') + '<main class="page"><p>This recipe was removed.</p></main>'; const v = Web.youtube(r.video_url), w = ui.clips = ui.clips && ui.clips.id === id ? ui.clips : { id, steps: r.steps.map(x => ({ ...x })) };
      return bar('Video per step') + `<main class="page clips"><div class="stick"><div class="video" id="stage"><button data-do="clipplay" data-v="${v.id}"><span>${icon('play')}</span>Play video</button></div><p class="stagebar"><span>Now at <b id="at">0:00</b></span><button class="link" data-do="nudge" data-d="-10" aria-label="Back 10 seconds">− 10 s</button><button class="link" data-do="nudge" data-d="10" aria-label="Ahead 10 seconds">+ 10 s</button></p></div>
        <p class="lede">Play the video. When a step begins, tap <b>Starts here</b>. When it ends, tap <b>Stops here</b>.</p>
        <button class="btn second" data-do="clipai">Or let Google AI find the times</button><p class="say" id="busy" role="status"></p>
        <ol class="marks">${w.steps.map((x, i) => `<li style="--c:${TONES[i % TONES.length]}"><header><b class="foil" aria-hidden="true">${i + 1}</b><span>${x.from == null ? 'No times yet' : x.to ? `${clock(x.from)} to ${clock(x.to)}` : `From ${clock(x.from)}`}</span></header><div class="txt">${stepText(words(x.text))}</div>
          <div class="cliprow">${[['from', 'Starts here', x.from != null], ['to', 'Stops here', !!x.to]].map(([k, t, on]) => `<button data-do="clipset" data-n="${i}" data-k="${k}"${on ? ' class="on"' : ''}>${t}${on ? `<b>${clock(x[k])}</b>` : ''}</button>`).join('')}</div>${x.from != null ? `<div class="cliprow small"><button data-do="cliptry" data-n="${i}" aria-label="Try step ${i + 1}">${icon('play')}Try it</button><button data-do="clipno" data-n="${i}" aria-label="Remove the times of step ${i + 1}">${icon('close')}Remove</button></div>` : ''}</li>`).join('')}</ol>
        <div class="dock"><button class="btn" data-do="clipsave">Save the times</button></div></main>`;
    };
    const timer = { onTime: t => { const b = $('#at'); if (b) b.textContent = clock(t); } };
    const redraw = () => { const m = $('.clips .marks'), d = document.createElement('div'); d.innerHTML = views.clips(top()); if (m) m.replaceWith(d.querySelector('.marks')); }; // keeps the video playing
    const useTimes = (steps, times) => steps.map((x, i) => { const { from, to, ...rest } = x; return { ...rest, ...clip(span((times || [])[i])) }; });
    Object.assign(acts, {
      clips: () => { ui.clips = null; go('clips', { id: top().id }); },
      clip: b => { ui.step = +b.dataset.n; go('cook', { id: top().id }); acts.clipgo(); if (c.awake) return c.awake(); },
      clipgo: () => { const r = find(top().id), v = Web.youtube(r.video_url), x = r.steps[ui.step]; if (playing(v.id)) jump(x.from != null ? x : { from: P.t }); else mount($('#stage'), v.id, x.from != null ? x : { from: v.start }); },
      clipplay: b => mount($('#stage'), b.dataset.v, {}, timer),
      nudge: b => { if (!P || !P.frame.isConnected) { toast('Play the video first.', true); return; } P.to = null; jump({ from: Math.max(0, P.t + +b.dataset.d) }); },
      clipset: b => {
        if (!P || !P.frame.isConnected) { toast('Play the video first.', true); return; } const xs = ui.clips.steps, n = +b.dataset.n, t = Math.round(P.t), k = b.dataset.k;
        if (k === 'to' && t <= (xs[n].from || 0)) { toast('This is before the start of the step.', true); return; }
        if (k === 'to' && xs[n].from == null) { toast('Set the start first.', true); return; }
        xs[n][k] = t; if (k === 'from') { if (xs[n].to && xs[n].to <= t) delete xs[n].to; const p = xs[n - 1]; if (p && p.from != null && !p.to && p.from < t) p.to = t; } ui.clips.new = true; redraw();
      },
      cliptry: b => { const x = ui.clips.steps[+b.dataset.n], v = Web.youtube(find(top().id).video_url); if (playing(v.id)) jump(x); else mount($('#stage'), v.id, x, timer); },
      clipno: b => { const x = ui.clips.steps[+b.dataset.n]; delete x.from; delete x.to; redraw(); },
      clipai: async () => {
        const w = ui.clips, r = find(w.id); if (w.steps.some(x => x.from != null) && !(await ask('Replace the times?', 'Google AI looks for the times of every step again. You can check them before you save.', 'Replace', 'Keep them'))) return;
        c.say('Watching the video… this can take a minute or two.');
        try { const d = await S.ai({ video: 'https://www.youtube.com/watch?v=' + Web.youtube(r.video_url).id, steps: w.steps.map(x => x.text) }); if (!Array.isArray(d.times)) throw new Error(NEED_AI); if (ui.clips !== w) return; w.steps = useTimes(w.steps, d.times); const k = w.steps.filter(x => x.from != null).length; if (top().v !== 'clips') return; redraw(); c.say(k ? `Found ${k} of ${w.steps.length} steps. Try a few with the play button, then save.` : 'Google AI did not find the steps in this video. Set them yourself below.'); }
        catch (e) { c.say(''); throw e; }
      },
      clipsave: async () => { const w = ui.clips, r = find(w.id); await store(r, w.steps.map(({ from, to, ...x }) => ({ ...x, ...clip({ from, to }) })), 'Saved. Start cooking, and the video stops at each step.'); ui.clips = null; return c.back(); },
      vread: async () => { // the recipe has only a video so far
        const r = find(top().id), v = Web.youtube(r.video_url); toast('Watching the video… this can take a minute or two.');
        const d = c.fromAI(await S.readRecipe({ video: 'https://www.youtube.com/watch?v=' + v.id }), {}); if (top().v !== 'recipe' || top().id !== r.id) return;
        c.openDraft({ ...JSON.parse(JSON.stringify(r)), ingredients: r.ingredients.length ? r.ingredients : d.ingredients, steps: d.steps, servings: r.servings || d.servings, minutes: r.minutes || d.minutes, category: r.category || d.category, cuisine: r.cuisine || d.cuisine, notes: [r.notes, d.notes].filter(Boolean).join('\n\n'), warn: d.warn }, true);
      }
    });

    // ---------- nutrition per portion ----------
    const N = [['kcal', 'Energy', 'kcal'], ['protein', 'Protein', 'g'], ['carbs', 'Carbs', 'g'], ['fat', 'Fat', 'g'], ['sugar', 'of which sugar', 'g'], ['saturated', 'of which saturated', 'g'], ['fibre', 'Fibre', 'g'], ['salt', 'Salt', 'g']];
    const lines = r => r.ingredients.filter(i => !i.head && (i.en || i.nl)).map(i => [[i.amount, i.unit].filter(Boolean).join(' '), i.en || i.nl, i.note].filter(Boolean).join(' '));
    const mark = r => { let h = 5381; for (const ch of lines(r).join('\n').toLowerCase()) h = (h * 33 ^ ch.codePointAt(0)) >>> 0; return h.toString(36); };
    const foodOf = r => (db.nutrition || []).find(x => x.recipe_id === r.id);
    const per = (r, k) => { const x = foodOf(r); return x && r.servings ? +x[k] / r.servings : null; };
    const show = (v, k) => k === 'kcal' ? String(Math.round(v / 5) * 5) : k === 'salt' ? String(Math.round(v * 10) / 10) : String(Math.round(v));
    const usable = r => r.category !== 'Ideas' && lines(r).length > 0, due = () => db.recipes.filter(r => usable(r) && (!foodOf(r) || foodOf(r).mark !== mark(r)));
    function foodBox(r) {
      if (!db.nutrition || !usable(r)) return ''; const x = foodOf(r), old = x && x.mark !== mark(r), by = r.servings || 1;
      if (!x) return S.demo ? '' : '<h2>Nutrition</h2><button class="btn second" data-do="food">Estimate the nutrition</button>';
      return `<h2>${r.servings ? 'Nutrition per portion' : 'Nutrition of the whole recipe'}</h2><div class="food">${N.slice(0, 4).map(([k, l, u]) => `<div><b>${show(x[k] / by, k)}</b><span>${k === 'kcal' ? 'kcal' : l + ', ' + u}</span></div>`).join('')}</div><p class="muted">${N.slice(4).map(([k, l, u]) => `${l.replace('of which ', '').replace(/^./, m => m.toUpperCase())} ${show(x[k] / by, k)} ${u}`).join(', ')}. ${x.source === 'web' ? 'From the website.' : 'An estimate by Google AI, for ' + (r.servings ? '1 of ' + r.servings + ' portions.' : 'everything together.')}${old ? ' <b>The ingredients have changed since.</b>' : ''}</p>${S.demo ? '' : `<button class="link" data-do="food">Estimate again</button>`}`;
    }
    async function estimate(rs) { // up to 8 recipes in one question
      const d = await S.ai({ foods: rs.map(r => r.title + '\n' + lines(r).join('\n')) }); if (!Array.isArray(d.foods)) throw new Error(NEED_AI);
      const rows = d.foods.map(x => { const r = rs[x.n - 1]; if (!r || !(x.kcal > 0)) return null; const o = { recipe_id: r.id, source: 'ai', mark: mark(r) }; for (const [k] of N) o[k] = Math.max(0, Math.round((+x[k] || 0) * 10) / 10); return o; }).filter(Boolean);
      if (!rows.length) throw new Error('Google AI could not estimate this. Try again.'); await S.foodSave(rows); return rows.length;
    }
    async function keepWeb(id, w) { // the website already gave the values per portion
      if (!db.nutrition || !w || !(w.kcal > 0)) return; const r = find(id); if (!r || !r.servings) return; const o = { recipe_id: id, source: 'web', mark: mark(r) }; for (const [k] of N) o[k] = Math.round((+w[k] || 0) * r.servings * 10) / 10; await S.foodSave([o]); await lists();
    }
    acts.food = async () => { const r = find(top().id); if (!r.servings) toast('Estimating the whole recipe, because the number of servings is not filled in…'); else toast('Estimating…'); await estimate([r]); await lists(); again(); };
    acts.foods = () => go('foods');
    acts.foodstop = () => { if (ui.foods) ui.foods.stop = true; };
    acts.foodall = async () => {
      const todo = due(), w = ui.foods = { all: todo.length, done: 0 }, draw = () => { if (top().v === 'foods') again(); }; draw();
      try { while (todo.length && !w.stop) { const xs = todo.splice(0, 8); try { w.done += await estimate(xs); } catch (e) { if (/could not (estimate|read)|too long/i.test(e.message)) { w.skip = (w.skip || 0) + xs.length; } else throw e; } await lists(); draw(); if (todo.length) await new Promise(r => setTimeout(r, 4000)); } }
      catch (e) { w.why = e.message; } w.over = true; draw();
    };
    views.foods = () => { const n = db.nutrition ? due().length : 0, all = db.recipes.filter(usable).length, w = ui.foods, run = w && !w.over; return bar('Nutrition') + `<main class="page">${S.demo ? '<p>This works in the real app.</p>' : !db.nutrition ? `<p>${NEED_SQL}</p>` : `<p>Google AI estimates energy, protein, carbs, fat, sugar, fibre and salt from the ingredients. It is an estimate: brands, cuts of meat and what stays in the pan make a difference.</p><div class="going"><b>${all - n} of ${all} recipes have it</b><i><span style="width:${Math.round(100 * (all - n) / (all || 1))}%"></span></i></div>
      ${run ? `<p role="status">Estimating… ${w.done} of ${w.all} done. Keep this screen open.</p><button class="btn second" data-do="foodstop">${w.stop ? 'Stopping…' : 'Stop'}</button>` : n ? `${w && w.why ? `<p class="warn">Stopped after ${w.done}: ${esc(w.why)} What is done is saved. You can continue later.</p>` : w && w.skip ? `<p>${w.skip} could not be estimated this time.</p>` : ''}<button class="btn" data-do="foodall">Estimate ${n === 1 ? '1 recipe' : n + ' recipes'}</button>` : '<p role="status">All recipes are done.</p>'}`}</main>`; };
    const EXTRA = { light: ['Up to 500 kcal per portion', r => { const k = per(r, 'kcal'); return k != null && k <= 500; }], protein: ['At least 25 g protein per portion', r => (per(r, 'protein') || 0) >= 25] };

    // ---------- posts from social media ----------
    views.post = a => bar('From ' + a.from) + `<main class="page"><p>${a.why ? esc(a.why) : esc(a.from) + ' did not let the app read this post.'} You can still save it in one of these ways:</p>
      <h2>Use the video</h2><p class="muted">Is the recipe said or shown in the video? In ${esc(a.from)}, tap Share, then Save video. Then choose it here. Not every video can be saved.</p><label class="btn file">Choose the video<input type="file" id="scanvid" accept="video/*"></label><p id="busy" role="status" class="muted"></p>
      <h2>Copy the text</h2><p class="muted">Open the post, tap “more” to see the whole text, copy it, and paste it here.</p><form data-form="post"><label>The text of the post<textarea id="posttext" rows="9" required>${esc(a.text || '')}</textarea></label><button class="btn second">Read the recipe</button></form>
      <h2>Or use screenshots</h2><p class="muted">When the text cannot be copied, or the recipe is only shown in the video, take screenshots of it. Up to 8 at a time.</p><button class="btn second" data-do="scan">Choose screenshots</button>
      ${a.link ? `<p><a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">Open the post</a></p>` : ''}</main>`;
    async function readText(text, extra) { // Google AI first, our own reader when that is not available
      try { return c.fromAI(await S.readRecipe({ text }), extra); }
      catch (e) { const r = T.recipe(text); if (!r.ingredients.length || /No recipe/.test(e.message)) throw e; const d = { ...c.blank(), title: r.title, servings: r.servings, minutes: r.minutes, ingredients: r.ingredients, steps: r.steps.map(s => ({ text: s.text })), notes: r.notes, ...extra }; d.warn = 'Google AI was not available, so the app read this text by itself. Check everything before you save.'; return d; }
    }
    async function fromPost(link, name) {
      let p, page; const stay = () => top().v === 'web', other = why => { if (stay()) go('post', { from: name, link, why, text: p && p.text }); };
      try { page = await S.fetchPage(name === 'TikTok' ? link.replace(/\/photo\/(?=\d)/, '/video/') : link); p = post(page); } catch (e) { console.error(e); return other(/^(TikTok does not|This TikTok)/.test(e.message) ? e.message : ''); }
      if (name === 'Pinterest' && p.link) return { site: p.link }; // the pin leads to the website with the recipe
      if (p.text.length < 60) return other(p.text ? 'The text of this post is too short to hold the recipe.' : '');
      c.say('Reading the recipe…'); let d; try { d = await readText(p.text, { source: 'web', source_url: link.slice(0, 2000) }); } catch (e) { return other(/No recipe/.test(e.message) ? 'The text of this post holds no recipe. It may be in the video, in a comment or on a website.' : e.message); }
      if (p.image) await c.fetchPhotos(d, p.image, S.fetchImage); if (stay()) c.openDraft(d, true);
    }
    forms.post = async () => { const a = top(); c.say('Reading the recipe…'); try { const d = await readText($('#posttext').value, { source: 'web', source_url: (a.link || '').slice(0, 2000) }); if (top().v === 'post') c.openDraft(d, true); } finally { c.say(''); } };

    // ---------- where to buy special ingredients ----------
    const shopLine = (x, q) => `<li><a href="${esc(q && x.find ? x.find(q) : x.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(x.name)}</b><small>${esc(x.about)}</small></a></li>`;
    const special = (en, nl) => kindsOf(en, nl).slice(0, 2).map(([k, , xs]) => `<h3>${k} shops</h3><ul>${xs.map(x => shopLine(x, en)).join('')}</ul>`).join('');
    const tip = (en, nl) => { const k = kindsOf(en, nl)[0]; return k ? `<small class="why">Not at AH? Try ${esc(k[2].filter(x => !x.map).map(x => x.name).concat(k[2].filter(x => x.map).map(x => x.about.replace(/^.*: /, 'a ')))[0])}</small>` : ''; };
    views.toko = () => {
      const m = KINDS.map(k => [k, []]); for (const [k, u] of c.usage().by) for (const [x, xs] of m) if (x[1].test(k + ' | ' + u.item.en)) xs.push([k, u]);
      return bar('Special ingredients') + `<main class="page wide shops"><p>Shops in the Netherlands for what Albert Heijn may not have. Tap an ingredient to see where to look and to save a link.</p>${m.map(([k, xs]) => `<section><h2>${k[0]}</h2>${xs.length ? `<div class="tags">${xs.sort((a, b) => b[1].ids.length - a[1].ids.length).slice(0, 14).map(([id, u]) => `<button data-do="item" data-k="${esc(id)}">${esc(u.item.en)}</button>`).join('')}</div>` : ''}<ul>${k[2].map(x => shopLine(x)).join('')}</ul></section>`).join('')}<p class="muted">Shops change their opening hours and what they sell, so check before you go.</p></main>`;
    };
    acts.toko = () => go('toko');

    // ---------- steps for recipes that only have a video or a link: read them all, then approve one by one ----------
    const FK = 'steps-to-approve', STALE = /\s*(The (full )?method is in the video\.|Only a video was saved in OneNote\.|The steps were not in the note, see the video\.)/g;
    let drafts = {}; try { drafts = JSON.parse(localStorage.getItem(FK)) || {}; } catch (e) { drafts = {}; }
    const keepDrafts = () => { try { localStorage.setItem(FK, JSON.stringify(drafts)); } catch (e) { /* no room: they stay until the app closes */ } };
    const bare = () => db.recipes.filter(r => !r.steps.length && (Web.youtube(r.video_url) || (r.source_url && !Web.unsafe(r.source_url)))), ready = () => bare().filter(r => drafts[r.id] && drafts[r.id].steps), failed = () => bare().filter(r => drafts[r.id] && drafts[r.id].why), toRead = () => bare().filter(r => !drafts[r.id]);
    const merged = r => { const d = drafts[r.id]; return { ...JSON.parse(JSON.stringify(r)), ingredients: r.ingredients.length ? r.ingredients : d.ingredients, steps: d.steps, servings: r.servings || d.servings, minutes: r.minutes || d.minutes, category: r.category || d.category, cuisine: r.cuisine || d.cuisine, notes: [(r.notes || '').replace(STALE, '').trim(), d.notes].filter(Boolean).join('\n\n') }; };
    const amount = i => [i.amount, i.unit].filter(Boolean).join(' ');
    async function readOne(r) {
      const v = Web.youtube(r.video_url); let x;
      if (v) x = c.fromAI(await S.readRecipe({ video: 'https://www.youtube.com/watch?v=' + v.id }), { video_url: r.video_url });
      else { const page = await S.fetchPage(r.source_url), w = Web.read(page.html, page.url); x = w && w.steps.length ? { ...w, steps: w.steps.map(s => ({ text: s.text })), notes: '' } : c.fromAI(await S.readRecipe({ text: Web.text(page.html) }), {}); }
      if (!x.steps.length) throw new Error('No steps were found in this.');
      return { steps: x.steps, ingredients: x.ingredients || [], servings: x.servings || null, minutes: x.minutes || null, category: x.category || '', cuisine: x.cuisine || '', notes: x.notes || '', from: v ? 'video' : 'page' };
    }
    // Google gives the same answer for a wrong key and for a video it may not open. A tiny question without a video tells them apart.
    const keyWorks = () => S.readRecipe({ text: 'Toast. 1 slice of bread. Toast the bread.' }).then(() => true, e => /no recipe was found/i.test(e.message));
    const fillText = w => w.stop ? 'Stopping after the ones it is reading now…' : `Reading ${w.done + 1 > w.all ? w.all : w.done + 1} of ${w.all}. Keep this screen open.`;
    function fillShow() { if (top().v !== 'fill') return; const w = ui.fill, b = $('#fillsay'); if (w && !w.over && b && $('.approve')) { b.textContent = fillText(w); const l = $('#fillleft'); if (l) l.textContent = leftText(); } else again(); } // do not redraw a recipe that someone is reading
    const leftText = () => { const k = ready().length; return k === 1 ? '1 to approve' : k + ' to approve'; };
    acts.fill = () => { ui.fillAt = ''; return go('fill'); };
    acts.fillstop = () => { if (ui.fill) ui.fill.stop = true; fillShow(); };
    acts.fillagain = () => { for (const r of failed()) delete drafts[r.id]; keepDrafts(); return acts.fillall(); };
    acts.fillall = async () => {
      if (ui.fill && !ui.fill.over) return; const todo = toRead(), w = ui.fill = { all: todo.length, done: 0 }; let lock = null;
      const hold = async () => { try { if (!document.hidden && !w.over) lock = await navigator.wakeLock.request('screen'); } catch (e) { /* the screen may turn off */ } };
      hold(); document.addEventListener('visibilitychange', hold); fillShow();
      const work = async () => { while (todo.length && !w.stop) { const r = todo.shift(); let d;
        try { d = await readOne(r); } catch (e) { let m = String(e.message || e); if (/refused the key/i.test(m) && Web.youtube(r.video_url) && await keyWorks()) m = 'Google may not open this video. It may be private, removed or only for adults.'; if (/quota|limit|exhausted|credits are used up|refused the key|not connected|failed to (fetch|send)|load failed|network/i.test(m)) { w.why = m; w.stop = true; break; } d = { why: m.slice(0, 200) }; }
        drafts[r.id] = d; w.done++; keepDrafts(); fillShow(); } };
      await Promise.all([work(), work()]); w.over = true; document.removeEventListener('visibilitychange', hold); if (lock) lock.release().catch(() => { }); if (top().v === 'fill' && $('.approve')) { const b = $('#fillrun'); if (b) b.remove(); } else fillShow();
    };
    const nextUp = () => { const xs = ready(), i = xs.findIndex(r => r.id === ui.fillAt); return xs[i < 0 ? 0 : i]; };
    acts.fillnext = () => { const xs = ready(), i = xs.findIndex(r => r.id === ui.fillAt); ui.fillAt = xs[(Math.max(0, i) + 1) % xs.length].id; again(); scrollTo(0, 0); };
    acts.fillok = async b => {
      const r = find(b.dataset.id); if (!r || !drafts[r.id]) return; const xs = ready(), n = xs[xs.findIndex(x => x.id === r.id) + 1]; b.disabled = true;
      try { await S.save(merged(r), r.id); } catch (e) { b.disabled = false; throw e; }
      delete drafts[r.id]; keepDrafts(); await reload(); ui.fillAt = n ? n.id : ''; toast('Saved: ' + r.title); if (top().v === 'fill') { again(); scrollTo(0, 0); }
    };
    acts.filledit = b => { const r = find(b.dataset.id); c.openDraft({ ...merged(r), warn: 'Google AI filled this in. Compare it with the ' + (drafts[r.id].from === 'video' ? 'video' : 'page') + ' before you save.' }, true); };
    acts.fillno = async b => { const r = find(b.dataset.id); if (!(await ask('Throw these steps away?', 'The recipe itself stays as it is. You can have it read again later.', 'Throw away', 'Keep them'))) return; drafts[r.id] = { why: 'You threw the steps away.' }; keepDrafts(); ui.fillAt = ''; again(); scrollTo(0, 0); };
    const fillButton = () => { const k = bare().length; return S.demo || !k ? '' : `<button class="btn" data-do="fill">${ready().length ? leftText() + ' with new steps' : `Fill in the steps of ${k === 1 ? '1 recipe' : k + ' recipes'}`}</button>`; };
    views.fill = () => {
      const w = ui.fill, run = w && !w.over, r = nextUp(), left = toRead().length, bad = failed(), xs = ready(); if (r) ui.fillAt = r.id;
      const status = run ? `<div class="fillrun" id="fillrun"><p role="status" id="fillsay">${fillText(w)}</p><button class="link" data-do="fillstop">Stop</button></div>` : w && w.why ? `<p class="warn">Stopped: ${esc(w.why)} What was read is kept. You can continue later.</p>` : '';
      let body;
      if (r) { const m = merged(r), d = drafts[r.id], v = Web.youtube(r.video_url), own = r.ingredients.length > 0;
        body = `<article class="approve"><p class="muted"><span id="fillleft">${leftText()}</span>${xs.length > 1 ? ` · <button class="link" data-do="fillnext">Next one</button>` : ''}</p><h2>${esc(r.title)}</h2>
          <p><a href="${esc(v ? 'https://www.youtube.com/watch?v=' + v.id : r.source_url)}" target="_blank" rel="noopener noreferrer">${v ? 'Watch the video' : 'Open the page'} to compare</a></p>
          <h3>Ingredients</h3><p class="muted">${own ? 'These were already in your recipe and stay the same.' : 'New, read from the ' + d.from + '.'}</p><ul class="fillin">${m.ingredients.map(i => 'head' in i ? `<li class="head">${esc(i.head)}</li>` : `<li><b>${esc(amount(i))}</b> ${esc(i.en || i.nl)}${i.note ? `, ${esc(i.note)}` : ''}</li>`).join('') || '<li>None found.</li>'}</ul>
          <h3>New steps</h3><ol class="marks">${m.steps.map((x, i) => `<li style="--c:${TONES[i % TONES.length]}"><header><b class="foil" aria-hidden="true">${i + 1}</b>${x.from != null ? `<span>${clock(x.from)}${x.to ? ' to ' + clock(x.to) : ''}</span>` : ''}</header><div class="txt">${stepText(words(x.text))}</div></li>`).join('')}</ol>
          ${d.notes ? `<h3>Tips</h3><p>${esc(d.notes)}</p>` : ''}
          <div class="fillbtns"><button class="btn second" data-do="filledit" data-id="${esc(r.id)}">Change something first</button><button class="link" data-do="fillno" data-id="${esc(r.id)}">Throw these steps away</button></div></article><div class="dock"><button class="btn" data-do="fillok" data-id="${esc(r.id)}">Approve and save</button></div>`;
      } else body = run ? '<p class="lede">The first recipe appears here in a minute or two.</p>' : left ? '' : `<p class="lede" role="status">${bad.length ? 'Everything that could be read is done.' : 'All done. Every recipe with a video or link has its steps.'}</p>`;
      const start = !run && left ? `<p class="lede">Google AI ${r ? 'can still read' : 'reads the video or page of'} ${left === 1 ? '1 recipe' : left + ' recipes'}${r ? '' : ' and writes down the steps'}. ${r ? '' : 'You approve each recipe before anything is saved. It takes about a minute per video, and you can stop and go on later on this phone or computer.'}</p><button class="btn${r ? ' second' : ''}" data-do="fillall">${r || w ? 'Read the other ' + left : 'Start reading'}</button>` : '';
      const trouble = !run && bad.length ? `<section><h2>Not read</h2><ul class="fillbad">${bad.map(x => `<li><button class="link" data-do="open" data-id="${esc(x.id)}">${esc(x.title)}</button><small>${esc(drafts[x.id].why)}</small></li>`).join('')}</ul><button class="btn second" data-do="fillagain">Try these again</button></section>` : '';
      return bar('Steps to approve') + `<main class="page">${status}${r ? '' : start}${body}${r ? start : ''}${trouble}</main>`;
    };
    return { fillButton, views, acts, forms, watch, tools, stage, timed, onTurn, useTimes, clip, foodBox, keepWeb, EXTRA, fromPost, readText, special, tip, post };
  };
  Object.assign(window.Extras, { word, isWord, clock, seconds, span, clip, social, post, kindsOf, KINDS });
})();
