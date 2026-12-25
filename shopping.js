// Where to buy: one list of all ingredients. Each line says Albert Heijn or somewhere else, and holds the link to the AH product.
window.Shopping = function (c) {
  'use strict';
  const { S, db, ui, T, P, esc, $, $$, icon, bar, top, toast, again, lists, shopsOf, foodPic, NEED_SQL } = c, G = window.Groceries;
  const AH = 'https://www.ah.nl/', find = w => AH + 'zoeken?query=' + encodeURIComponent(w);
  const productOf = k => (db.ah || []).find(x => x.key === k);
  // 'ah', 'else' or '' when nobody has said it yet. A saved product or shop link says it as well.
  function place(k) { const b = (db.buyAt || []).find(x => x.key === k); if (b) return b.ah ? 'ah' : 'else'; return productOf(k) ? 'ah' : (db.shops || []).some(x => x.key === k) ? 'else' : ''; }
  let rows = [], active = '', more = 60, wants = new Map(), timer = null, saving = Promise.resolve();
  const RK = 'ah-right', right = new Set((() => { try { return JSON.parse(localStorage.getItem(RK)) || []; } catch (e) { return []; } })()), asked = new Map(), idOf = x => x.k + '|' + (productOf(x.k) || {}).name;
  const ask1 = x => { if (place(x.k) !== 'ah' || !productOf(x.k)) return false; const i = idOf(x); if (right.has(i)) return false; if (!asked.has(i)) asked.set(i, doubt(x)); return asked.get(i); }; // may be the wrong product
  const F = { '': ['All', () => true], check: ['Check these links', ask1], none: ['Not chosen', x => !place(x.k)], ah: ['Albert Heijn', x => place(x.k) === 'ah'], link: ['AH, no link yet', x => place(x.k) === 'ah' && !productOf(x.k)], else: ['Elsewhere', x => place(x.k) === 'else'] };
  const all = () => c.stuff();
  // What our AH receipts or a saved product tell is AH; what the special shops are for is somewhere else.
  const guess = x => (db.usuals || []).some(u => u.key === x.k) ? 'ah' : window.Extras.kindsOf(x.en, x.nl).length ? 'else' : '';

  function line(x) {
    const p = productOf(x.k), at = place(x.k), nl = x.nl || x.en, others = shopsOf(x.k).filter(s => !s.ah), pick = (v, l) => `<button data-do="buyat" data-k="${esc(x.k)}" data-v="${v}" aria-pressed="${at === v}">${l}</button>`;
    return `<li data-k="${esc(x.k)}" class="${active === x.k ? 'now' : ''}"><div class="who">${foodPic(x.k, false, x.mine)}<span><b>${esc(x.en || x.nl)}</b>${x.nl && x.nl !== x.en ? `<small lang="nl">${esc(x.nl)}</small>` : ''}</span><span class="where" role="group" aria-label="Where to buy ${esc(x.en)}">${pick('ah', 'AH')}${pick('else', 'Elsewhere')}</span></div>
      ${at === 'else' ? (others.length ? `<p class="at">${others.map(o => `<a href="${esc(c.safeUrl(o.url))}" target="_blank" rel="noopener noreferrer">${esc(o.shop)}</a>`).join(', ')}</p>` : c.tip(x.en, x.nl).replace(/^<small class="why">Not at AH\? /, '<p class="at">').replace(/<\/small>$/, '</p>'))
        : p ? `<p class="at">${icon('check')}<a lang="nl" href="${AH}producten/product/wi${p.product_id}" target="_blank" rel="noopener noreferrer">${esc(p.name || 'Product ' + p.product_id)}</a><button class="link" data-do="ahforget" data-k="${esc(x.k)}">Change</button>${ask1(x) ? `<button class="link" data-do="buyok" data-k="${esc(x.k)}">This is right</button>` : ''}</p>`
          : `<div class="get">${bought.length ? best(bought, x).slice(0, 2).map(g => `<button class="mini had" data-do="ahuse" data-k="${esc(x.k)}" data-id="${g.p.id}" lang="nl">${icon('plus')}${esc(g.p.name)}</button>`).join('') : ''}<a class="mini" data-find="${esc(x.k)}" href="${esc(find(nl))}" target="_blank" rel="noopener noreferrer">${icon('search')}Search AH</a><button class="mini" data-do="ahpaste" data-k="${esc(x.k)}">${icon('link')}Paste link</button></div>`}</li>`;
  }
  const chosen = () => { const q = T.norm(ui.buyq || '').split(' ').filter(Boolean); return all().filter(x => F[ui.buyf || ''][1](x) && q.every(w => c.hits(T.norm(x.en + ' ' + x.nl), w))); };
  const list = () => rows.slice(0, more).map(line).join('') || '<li><p>Nothing here.</p></li>';
  const count = () => { const xs = all(), n = k => xs.filter(F[k][1]).length, done = xs.filter(x => productOf(x.k)).length; return { xs, n, done }; };
  const chips = () => { const { n } = count(); return Object.keys(F).filter(k => k !== 'check' || n(k) || ui.buyf === k).map(k => `<button data-do="buyf" data-k="${k}" aria-pressed="${(ui.buyf || '') === k}">${F[k][0]}<small>${n(k)}</small></button>`).join(''); };
  const open = () => all().filter(x => !place(x.k));
  const rest = () => { const xs = open(), e = xs.filter(x => guess(x) === 'else').length, n = xs.length - e; return xs.length > 1 ? `<button class="btn second" data-do="buyeasy">I buy most at AH: fill in all ${xs.length}</button><p class="muted small">${n} go to Albert Heijn${e ? `, and ${e} from special shops go to Elsewhere` : ''}. Then change only the few that are wrong.</p>` : ''; };
  const moreBtn = () => rows.length > more ? `<button class="btn second" data-do="buymore">Show more (${rows.length - more})</button>` : '';
  function fresh(k) { // one line and the numbers, so the page does not jump
    const li = $(`.buy li[data-k="${CSS.escape(k)}"]`), x = all().find(y => y.k === k); if (li && x) li.outerHTML = line(x); const t = $('#buychips'); if (t) { t.innerHTML = chips(); $('#buyrest').innerHTML = rest(); }
  }
  function redraw() { rows = chosen(); const b = $('.buy'); if (b) { b.innerHTML = list(); $('#buymore').innerHTML = moreBtn(); $('#buychips').innerHTML = chips(); $('#buyrest').innerHTML = rest(); } }

  // The pages of ah.nl to copy, and which of our groups are on each.
  const AISLES = [['Spices and dried herbs', 'producten/20447/kruiden-specerijen-garnering', ['Spices and seasoning']], ['Baking', 'producten/10299/bakproducten', ['Baking']], ['Vegetables and fresh herbs', 'producten/6401/groente-aardappelen', ['Vegetables', 'Fresh herbs']], ['Sauces, oils and tins', 'producten/6409/soepen-sauzen-kruiden-olie', ['Sauces and spreads', 'Oils and vinegar', 'Tins and jars']], ['Pasta, rice and world food', 'producten/1796/pasta-rijst-wereldkeuken', ['Grains and pasta']], ['Dairy and eggs', 'producten/1730/zuivel-eieren', ['Dairy and eggs']], ['Cheese', 'producten/kaas-vleeswaren-delicatessen/kaas', ['Cheese']], ['All other aisles', 'producten', null]];
  const noLink = () => all().filter(x => place(x.k) !== 'else' && !productOf(x.k)), groupOf = x => (P.exact(x.en) || P.exact(x.nl) || x).group || '';
  function aisles() {
    const xs = noLink(), known = new Set(AISLES.flatMap(a => a[2] || [])), rest = new Map(); for (const x of xs) { const g = groupOf(x); if (!known.has(g)) rest.set(g, (rest.get(g) || 0) + 1); }
    return AISLES.map(([name, path, gs]) => { const n = xs.filter(x => gs ? gs.includes(groupOf(x)) : !known.has(groupOf(x))).length, more = gs ? '' : [...rest.keys()].filter(Boolean).join(', '); return n ? `<li><a href="${AH + path}" target="_blank" rel="noopener noreferrer"><span><b>${name}</b>${more ? `<small>${esc(more)}</small>` : ''}</span><span>${n} without a link</span></a></li>` : ''; }).join('');
  }

  const views = {
    buy: () => {
      if (!db.buyAt || !db.ah) return bar('Where we buy it') + `<main class="page"><p>${NEED_SQL}</p></main>`;
      rows = chosen();
      return bar('Where we buy it') + `<main class="page wide"><p>Choose AH or Elsewhere. For AH: tap Search AH, copy the link of the product you buy, come back and tap Paste link.</p>
        <label class="search">${icon('search')}<input id="buyq" type="search" aria-label="Search ingredients" placeholder="English or Dutch" value="${esc(ui.buyq || '')}"></label>
        <div id="buyrest">${rest()}</div>
        <button class="link" data-do="buymany">Add many links at once, aisle by aisle</button>${bought.length ? `<p class="muted small">The app knows ${bought.length} AH products from the pages you pasted. Where one may fit, tap it to use it.</p>` : ''}
        <div class="tags states" id="buychips" role="group" aria-label="Show">${chips()}</div><ul class="buy">${list()}</ul><div id="buymore">${moreBtn()}</div></main>`;
    },
    buymany: () => {
      const m = ui.many;
      if (!m) return bar('Add many links') + `<main class="page"><p>${noLink().length} ingredients have no link yet. One page of ah.nl can fill in many at once.</p><ol class="how"><li>On a computer, open an aisle below. Scroll down and tap <b>Meer resultaten</b> (More results) a few times.</li><li>Copy the whole page: Ctrl+A, then Ctrl+C.</li><li>Click in the box and paste: Ctrl+V. Check the matches and save.</li></ol><div id="manybox" contenteditable="true" role="textbox" aria-label="Paste the copied page here" data-hint="Paste here"></div><p class="say" role="status" id="manysay"></p><h2>Aisles at ah.nl</h2><ul class="aisles">${aisles()}</ul><p class="muted small">Your own <b>Eerder gekocht</b> page works too. It shows shop purchases of about the last three months.</p></main>`;
      return bar('Check the matches') + `<main class="page wide"><p>${m.products} products found. ${m.rows.length ? `${m.rows.length} ${m.rows.length === 1 ? 'ingredient has' : 'ingredients have'} a possible match. Untick what is wrong.` : 'None of them matches an ingredient without a link.'}</p><ul class="match">${m.rows.map((r, i) => `<li><label><input type="checkbox" data-m="${i}" ${r.on ? 'checked' : ''}><span><b>${esc(r.x.en)}</b><small lang="nl">${esc(r.x.nl)}</small></span></label><select data-ms="${i}" aria-label="Product for ${esc(r.x.en)}" lang="nl">${r.ps.map((p, j) => `<option value="${j}" ${j === r.at ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></li>`).join('')}</ul>${m.rows.length ? `<div class="dock"><button class="btn" data-do="manysave">Save the ticked ones</button></div>` : '<button class="btn second" data-do="manyagain">Paste another page</button>'}</main>`;
    }
  };

  async function put(k, p) { // the product someone chose
    const x = all().find(y => y.k === k), row = { key: k, product_id: p.id, name: p.name.slice(0, 120) };
    await S.ahSave(row); db.ah = db.ah.filter(y => y.key !== k).concat(row);
    if (place(k) !== 'ah') { await S.buySave([{ key: k, ah: true }]); db.buyAt = db.buyAt.filter(y => y.key !== k).concat({ key: k, ah: true }); }
    active = ''; fresh(k); toast('Saved for ' + (x ? x.en || x.nl : k) + (p.name ? ': ' + p.name : ''));
  }
  async function take(k, text) {
    const x = G.shopLink(text), p = G.product(text); if (x && x.ah) return put(k, { id: x.ah.id, name: x.name || x.ah.name }); if (p && /ah\.nl/i.test(text)) return put(k, p);
    if (x && x.shop !== 'Albert Heijn') { toast('This link is from ' + x.shop + ', not from Albert Heijn. Choose Elsewhere, then open the ingredient to save it.', true); return; }
    toast(text.trim() ? 'This is not the link of an AH product. Open the product first, then copy its link.' : 'Nothing was copied yet. Copy the link of the product first.', true);
  }
  function box(k) { // when the browser does not let the app read what was copied
    const g = $(`.buy li[data-k="${CSS.escape(k)}"] .get`); if (!g || $('input', g)) return; g.insertAdjacentHTML('beforeend', `<input class="put" data-put="${esc(k)}" inputmode="url" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Paste the link here" placeholder="Paste the link here">`); $('input', g).focus();
  }
  function flush() { // choices are sent together, a moment after the last tap
    clearTimeout(timer); const xs = [...wants].map(([key, ah]) => ({ key, ah })); if (!xs.length) return saving; wants = new Map();
    return saving = saving.catch(() => {}).then(() => S.buySave(xs)).catch(async e => { toast(navigator.onLine === false ? 'No connection. Your last choices were not saved.' : 'Your last choices were not saved. ' + e.message, true); await lists().catch(() => {}); if (top().v === 'buy') redraw(); });
  }
  const mark = (k, ah) => { db.buyAt = db.buyAt.filter(x => x.key !== k).concat({ key: k, ah }); wants.set(k, ah); clearTimeout(timer); timer = setTimeout(flush, 700); };
  addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  // ---------- many at once ----------
  const plain = s => T.norm(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/'s\b/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(w => w.length > 1 && !/^\d/.test(w)), stem = w => w.length > 4 ? w.replace(/(?:en|es|s|e)$/, '').replace(/([aeou])\1/g, '$1') : w;
  // What the same thing is called on the shelf at Albert Heijn.
  const SHELF = { 'Cumin': 'komijn,komijnzaad,djinten', 'Chillies': 'rode peper,groene peper,rode pepers,spaanse peper,chilipeper,rawit', 'Spring onions': 'bosui,bosuitjes,lente ui', 'Onions': 'uien,gele uien,ui', 'Red onions': 'rode ui,rode uien', 'Garlic': 'knoflook', 'Ginger': 'gember,gemberwortel', 'Leeks': 'prei', 'Potatoes': 'aardappelen,aardappel,krieltjes,kruimige aardappelen', 'Sweet potatoes': 'zoete aardappel', 'Carrots': 'wortel,wortelen,winterpeen,bospeen,peen,worteltjes', 'Beetroot': 'bieten,rode bieten', 'Celery': 'bleekselderij', 'Cucumber': 'komkommer', 'Tomatoes': 'tomaten,trostomaten,vleestomaten,roma tomaten', 'Cherry tomatoes': 'cherrytomaten,snoeptomaten,snoepgroente tomaat,kerstomaten', 'Bell peppers': 'paprika,paprika mix,puntpaprika', 'Mushrooms': 'champignons,kastanjechampignons', 'Courgette': 'courgette', 'Lettuce': 'sla,ijsbergsla,kropsla,little gem', 'Spinach': 'spinazie,bladspinazie', 'Green beans': 'sperziebonen,haricots verts', 'Sweetcorn': 'mais,maiskorrels', 'Lemons': 'citroen,citroenen', 'Limes': 'limoen,limoenen', 'Oranges': 'sinaasappel,sinaasappelen,handsinaasappelen,perssinaasappelen', 'Apples': 'appel,appels,elstar,jonagold,appeltjes', 'Bananas': 'banaan,bananen', 'Coriander': 'koriander', 'Parsley': 'peterselie,bladpeterselie', 'Salt': 'zout,keukenzout,zeezout,tafelzout', 'Black pepper': 'zwarte peper,peper zwart', 'Cinnamon': 'kaneel', 'Ground coriander': 'koriander gemalen,korianderzaad,ketoembar', 'Paprika powder': 'paprikapoeder,paprika mild', 'Smoked paprika': 'paprikapoeder gerookt,gerookte paprika', 'Turmeric': 'kurkuma,geelwortel,koenjit', 'Nutmeg': 'nootmuskaat', 'Ground ginger': 'gember gemalen,gemberpoeder,djahe', 'Garlic powder': 'knoflookpoeder', 'Onion powder': 'uienpoeder', 'Curry powder': 'kerriepoeder,kerrie', 'Bay leaves': 'laurier,laurierblad,laurierblaadjes', 'Dried oregano': 'oregano', 'Flour': 'bloem,tarwebloem,patentbloem', 'Self-raising flour': 'zelfrijzend bakmeel', 'Cornflour': 'maizena,maiszetmeel', 'Sugar': 'suiker,kristalsuiker', 'Brown sugar': 'basterdsuiker,rietsuiker,bruine suiker', 'Icing sugar': 'poedersuiker', 'Baking powder': 'bakpoeder', 'Baking soda': 'baking soda,zuiveringszout', 'Yeast': 'gist,instantgist', 'Vanilla extract': 'vanille extract,vanille aroma', 'Honey': 'honing', 'Soy sauce': 'sojasaus,soja saus,ketjap asin', 'Sweet soy sauce': 'ketjap manis,ketjap', 'Fish sauce': 'vissaus,fish sauce', 'Worcestershire sauce': 'worcestersaus,worcestershire', 'Mustard': 'mosterd', 'Mayonnaise': 'mayonaise', 'Ketchup': 'ketchup,tomatenketchup', 'Tomato paste': 'tomatenpuree', 'Tinned tomatoes': 'tomatenblokjes,gepelde tomaten,tomaten in blik,gezeefde tomaten', 'Coconut milk': 'kokosmelk', 'Chickpeas': 'kikkererwten', 'Kidney beans': 'kidneybonen', 'Lentils': 'linzen', 'Rice': 'rijst,witte rijst,pandanrijst,basmatirijst', 'Basmati rice': 'basmati rijst,basmatirijst', 'Breadcrumbs': 'paneermeel,panko', 'Eggs': 'eieren,scharreleieren,uitloopeieren', 'Milk': 'melk,halfvolle melk,volle melk', 'Butter': 'boter,roomboter,ongezouten roomboter', 'Cream': 'slagroom,kookroom', 'Creme fraiche': 'creme fraiche', 'Yoghurt': 'yoghurt,volle yoghurt,magere yoghurt', 'Greek yoghurt': 'griekse yoghurt,yoghurt griekse stijl', 'Parmesan': 'parmezaanse kaas,parmigiano reggiano,grana padano', 'Cheese': 'kaas,geraspte kaas,jong belegen', 'Cream cheese': 'roomkaas,philadelphia', 'Chicken': 'hele kip', 'Chicken breast': 'kipfilet,scharrel kipfilet', 'Chicken thighs': 'kipdijfilet,kippendij,kippendijen', 'Chicken legs': 'kippenbouten,kippenpoten,drumsticks', 'Chicken wings': 'kippenvleugels,kipvleugels', 'Minced beef': 'rundergehakt', 'Minced meat': 'gehakt,half om half gehakt', 'Beef': 'runderlappen,riblappen,sucadelappen,rundvlees,stoofvlees', 'Steak': 'biefstuk,entrecote,ribeye', 'Pork': 'varkenshaas,karbonade,varkensvlees,speklappen', 'Bacon': 'spekreepjes,spekblokjes,ontbijtspek,bacon', 'Prawns': 'garnalen,gamba', 'Salmon': 'zalm,zalmfilet', 'Tuna': 'tonijn,tonijnstukken', 'Olive oil': 'olijfolie', 'Sunflower oil': 'zonnebloemolie', 'Vegetable oil': 'zonnebloemolie,plantaardige olie', 'Vinegar': 'azijn,natuurazijn', 'Balsamic vinegar': 'balsamico azijn,aceto balsamico', 'Peanut butter': 'pindakaas', 'Peanuts': 'pindas', 'Almonds': 'amandelen', 'Walnuts': 'walnoten', 'Raisins': 'rozijnen', 'Oats': 'havermout,havervlokken' };
  const FILL = new Set('ah biologisch bio terra excellent verse vers nederlandse de het een van voor met en los per stuk stuks pack gram kg ml cl st grootverpakking voordeelverpakking klein grote groot gemalen gesneden gerold heel hele mild fijn grof naturel zak bakje pot blik tros verstegen silvo euroma honig koopmans kikkoman campina arla becel knorr maggi conimex blue dragon lassie heinz calve go tan dr oetker levure chiquita ready to eat vet dodoni robertsons schwartz mutti bertolli grand italia bonduelle hak'.split(' '));
  // Something made with it or tasting of it is not the ingredient itself.
  const MADE = /(chips|saus|sauzen|soep|koek|koekjes|snoep|drop|drank|drink|thee|ijs|cake|taart|salade|pizza|smaak|mix|kruidenmix|dressing|dip|spread|burger|stengels|crackers|sticks|toast|brood|broodje|wraps?|shampoo|zeep|maaltijd|schotel|noodles|spray|limonade|frisdrank|sap|smoothie|yoghurt|kaas|tapenade|hummus|marinade|kroketten|snacks?|worst|olie|azijn|poeder|boter|bouillon|puree|meel|bloem|vlokken|korst|melk|pasta|ketchup|pesto)$/;
  function products(html, text) {
    const m = new Map(), add = (href, label) => { const p = G.product(href); if (!p || !/wi\d/i.test(href)) return; const name = p.name || String(label || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!m.has(p.id) || !m.get(p.id).name) m.set(p.id, { id: p.id, name }); };
    if (html) for (const a of new DOMParser().parseFromString(html, 'text/html').querySelectorAll('a[href*="/producten/product/wi"]')) add(a.getAttribute('href'), a.getAttribute('title') || a.textContent);
    for (const u of String(text || '').match(/https?:\/\/[^\s<>"]*ah\.nl\/producten\/product\/wi\d+[^\s<>"]*/gi) || []) add(u, '');
    return [...m.values()].filter(p => p.name);
  }
  const LOOSE = new Set(['paprika', 'puree', 'jam', 'ginger ale', 'soy', 'fish', 'peper', 'pepper', 'room', 'worst', 'fruit']);
  const NEVER = /vaatwas|wasmiddel|afwas|shampoo|douche|tandpasta|zeep|reiniger|hondenvoer|kattenvoer|geurkaars|\blay s\b|\blays\b|sensations|doritos|pringles|ben en jerry|popcorn|magnum\b/; // not food, or a snack
  const calls = new Map(); // every name an ingredient goes by, as words
  function namesOf(x) {
    if (!calls.has(x.k)) { const m = P.exact(x.en) || P.exact(x.nl); calls.set(x.k, [...new Set([x.nl, x.en, ...(SHELF[x.en] || '').split(','), ...(m ? m.names.filter(n => !LOOSE.has(n)) : [])].filter(Boolean))].map(n => plain(n).map(stem)).filter(w => w.length)); }
    return calls.get(x.k);
  }
  // 0 to 1: how sure we are that this product is this ingredient.
  function sure(names, p) {
    let best = 0; if (!p.w) { p.raw = plain(p.name); p.w = p.raw.map(stem); }
    if (NEVER.test(p.raw.join(' '))) return 0;
    for (const want of names) {
      const each = want.map(q => p.w.includes(q) ? 1 : q.length > 3 && p.w.some(y => y.endsWith(q)) ? 0.85 : q.length > 4 && p.w.some(y => y.startsWith(q)) ? 0.5 : 0); if (!each.every(Boolean)) continue;
      const rest = p.w.filter((y, i) => !want.includes(y) && !FILL.has(y) && !FILL.has(p.raw[i]) && !want.some(q => q.length > 3 && y.includes(q))), made = p.raw.some((y, i) => MADE.test(y) && !want.includes(p.w[i]) && !want.some(q => p.w[i].endsWith(q)));
      best = Math.max(best, each.reduce((a, b) => a + b, 0) / each.length - rest.length * 0.13 - (made ? 0.45 : 0) + (want.length - 1) * 0.02);
    }
    return best;
  }
  // A product that fits another ingredient better is not this one: sweet soy sauce, smoked paprika.
  const base = new Map(), known = () => { if (!base.size) for (const m of P.all()) base.set(m.en, namesOf({ k: 'all:' + m.en, en: m.en, nl: m.nl })); return base; };
  function other(p, x, n) { const me = (P.exact(x.en) || P.exact(x.nl) || x).en; if (!p.top) p.top = [...known()].map(([en, w]) => [en, sure(w, p)]).filter(t => t[1] > 0.5).sort((a, b) => b[1] - a[1]); const t = p.top.find(t => t[0] !== me); return t && t[1] > n + 0.01 ? t[0] : ''; }
  const doubt = x => { const p = productOf(x.k); if (!p || !p.name) return false; const q = { name: p.name }, n = sure(namesOf(x), q); return n < 0.6 || !!other(q, x, n); };
  const best = (ps, x) => ps.map(p => ({ p, n: sure(namesOf(x), p) })).filter(g => g.n > 0.25).map(g => g.n >= 0.6 && other(g.p, x, g.n) ? { p: g.p, n: 0.5 } : g).sort((a, b) => b.n - a.n || /^ah /i.test(b.p.name) - /^ah /i.test(a.p.name) || a.p.name.length - b.p.name.length);
  const match = (ps, xs) => xs.map(x => { const got = best(ps, x); return got.length ? { x, ps: got.slice(0, 10).map(g => g.p), at: 0, on: got[0].n >= 0.6 } : null; }).filter(Boolean).sort((a, b) => b.on - a.on || a.x.en.localeCompare(b.x.en));
  // The products someone pasted stay on this device, so every line can suggest one later.
  const BK = 'ah-bought'; let bought = []; try { bought = JSON.parse(localStorage.getItem(BK)) || []; } catch (e) { bought = []; }
  function remember(ps) { const m = new Map(bought.map(p => [p.id, { id: p.id, name: p.name }])); for (const p of ps) m.set(p.id, { id: p.id, name: p.name }); bought = [...m.values()].slice(-2000); try { localStorage.setItem(BK, JSON.stringify(bought.map(({ id, name }) => ({ id, name })))); } catch (e) { /* no room */ } }

  const acts = {
    buy: () => { more = 60; active = ''; return c.go('buy'); }, buyf: b => { ui.buyf = b.dataset.k; more = 60; redraw(); }, buymore: () => { more += 60; redraw(); },
    buyat: b => { const { k, v } = b.dataset; if (place(k) === v) return; mark(k, v === 'ah'); fresh(k); const n = $(`.buy li[data-k="${CSS.escape(k)}"] [data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); },
    buyeasy: async () => { const xs = open().map(x => ({ key: x.k, ah: guess(x) !== 'else' })), n = xs.filter(x => x.ah).length, e = xs.length - n; if (!(await c.ask('Fill in all ' + xs.length + '?', n + ' go to Albert Heijn' + (e ? ' and ' + e + ' to Elsewhere' : '') + '. What you chose yourself stays as it is, and you can change each one.', 'Fill in', 'Cancel', true))) return; await S.buySave(xs); await lists(); again(); toast(n + ' set to AH, ' + e + ' to elsewhere'); },
    buyok: b => { const x = all().find(y => y.k === b.dataset.k); if (!x) return; right.add(idOf(x)); try { localStorage.setItem(RK, JSON.stringify([...right].slice(-1500))); } catch (e) { /* no room */ } again(); },
    ahuse: async b => { const p = bought.find(y => y.id === +b.dataset.id); if (p) await put(b.dataset.k, p); },
    ahpaste: async b => { const k = b.dataset.k; let t; try { t = await navigator.clipboard.readText(); } catch (e) { return box(k); } if (!G.product(t) && !G.shopLink(t)) box(k); await take(k, t); },
    ahforget: async b => { const k = b.dataset.k; if (place(k) !== 'ah' || !(db.buyAt || []).some(x => x.key === k)) mark(k, true); await S.ahDrop(k); db.ah = db.ah.filter(x => x.key !== k); fresh(k); },
    buymany: () => { ui.many = null; return c.go('buymany'); }, manyagain: () => { ui.many = null; again(); },
    manysave: async () => { const xs = ui.many.rows.filter(r => r.on); if (!xs.length) { toast('Tick at least one.', true); return; } await S.ahSave(xs.map(r => ({ key: r.x.k, product_id: r.ps[r.at].id, name: r.ps[r.at].name.slice(0, 120) }))); await S.buySave(xs.map(r => ({ key: r.x.k, ah: true }))); await lists(); ui.many = null; again(); scrollTo(0, 0); toast(xs.length + (xs.length === 1 ? ' link saved. ' : ' links saved. ') + noLink().length + ' to go'); }
  };
  document.addEventListener('click', e => { const a = e.target.closest('[data-find]'); if (!a) return; active = a.dataset.find; $$('.buy li').forEach(x => x.classList.toggle('now', x.dataset.k === active)); });
  document.addEventListener('input', e => { if (e.target.id === 'buyq') { ui.buyq = e.target.value; more = 60; redraw(); } if (e.target.dataset.m) ui.many.rows[+e.target.dataset.m].on = e.target.checked; });
  document.addEventListener('change', e => { const d = e.target.dataset; if (d.ms) { const r = ui.many.rows[+d.ms]; r.at = +e.target.value; r.on = true; $(`[data-m="${d.ms}"]`).checked = true; } if (d.put && e.target.value) take(d.put, e.target.value).catch(x => toast(x.message, true)); });
  document.addEventListener('paste', e => {
    const v = top().v, d = e.clipboardData; if (!d) return;
    if (v === 'buymany' && !ui.many) {
      e.preventDefault(); const ps = products(d.getData('text/html'), d.getData('text/plain')); if (!ps.length) { $('#manysay').textContent = 'No AH products were found in this. Copy the whole page with the products on it.'; return; }
      remember(ps); ui.many = { products: ps.length, rows: match(ps, all().filter(x => !productOf(x.k) && place(x.k) !== 'else')) }; again(); scrollTo(0, 0); return;
    }
    if (v !== 'buy') return; const k = e.target.dataset && e.target.dataset.put || (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) ? '' : active); if (!k) return; e.preventDefault(); take(k, d.getData('text/plain')).catch(x => toast(x.message, true)); // Ctrl+V after Search AH
  });
  return { views, acts, place };
};
