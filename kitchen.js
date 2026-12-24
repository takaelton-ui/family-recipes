// Kitchen sums: metric amounts, oven temperatures, and which ingredients a step uses.
(function (root) {
  'use strict';
  const T = root.RecipeText, P = root.Pantry, G = root.Groceries;
  const VOL = { cup: 240 }, MASS = { oz: 28.35, lb: 453.6 };
  const near = n => n < 10 ? Math.round(n * 2) / 2 : n < 50 ? Math.round(n) : n < 250 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10;
  const big = (n, a, b) => n >= 1000 ? Math.round(n / 50) / 20 + ' ' + b : near(n) + ' ' + a;
  const canMetric = i => !('head' in i) && (i.unit in VOL || i.unit in MASS) && T.amount(i.amount) > 0;
  // One ingredient as written, or in g, ml and kg. A cup of flour weighs less than a cup of sugar, so known ones go to grams.
  function amount(i, k, metric) {
    const plain = [T.scale(i.amount, k, i.unit), i.unit].filter(Boolean).join(' ');
    if (!metric || !canMetric(i)) return plain;
    const xs = T.numbers(i.amount).map(n => n * k), m = P.matches(i)[0], cup = m && G.CUP[m.en];
    const [per, a, b] = MASS[i.unit] ? [MASS[i.unit], 'g', 'kg'] : cup ? [cup, 'g', 'kg'] : [240, 'ml', 'l'];
    const said = xs.map(n => big(n * per, a, b));
    return said.length > 1 && said[0].split(' ')[1] === said[1].split(' ')[1] ? said[0].split(' ')[0] + '–' + said[1] : said.join(' – ');
  }
  // "350F", "400-degree oven", "350oF (180oC)" -> "180 °C (350 °F)"
  const toC = f => { const c = (f - 32) / 1.8; return f < 250 ? Math.round(c) : Math.round(c / 10) * 10; };
  // Without an F it is only Fahrenheit from 300 up: "180 degrees" on an air fryer can be Celsius already. Where Celsius is given too, nothing changes.
  const CEL = /\d\s*(?:°|º|˚|o|deg(?:rees?)?)?\s*(?:C\b|celsius)/i;
  function warm(s) {
    s = String(s);
    return s.replace(/\b(\d{2,3})(?:\s*(?:-|–|to)\s*(\d{3}))?(?:\s*(?:°|º|˚)(?:\s*(F)\b)?|\s*o?(F)\b|[\s-]*degrees?\b(?:\s*(fahrenheit|F\b))?)/gi, (all, a, b, f1, f2, f3, at) => {
      const f = f1 || f2 || f3, hi = +(b || a);
      if (hi > 700 || hi < 90 || !f && hi < 300 || CEL.test(s.slice(Math.max(0, at - 14), at + all.length + 16))) return all;
      return `${toC(+a)}${b ? '–' + toC(+b) : ''} °C (${a}${b ? '–' + b : ''} °F)`;
    });
  }
  // ---------- what the oven has to do ----------
  // Temperatures inside the meat, of oil or of an air fryer are not oven settings.
  const HOT = /\b(oven|bake|baking|roast|preheat|pre-heat|broil|gas (?:mark )?\d)\b/i, NOTOVEN = /(internal|thermometer|registers?|reads|reaches|meat|centre of|center of|air ?fry(?:er)?|\boil\b|syrup|slow cooker|dutch oven|skillet|frying pan)[^.]{0,40}$/i;
  // "2 1/2 hours", "3-1/2" and "2½" are one number
  const PART = { '½': .5, '¼': .25, '¾': .75, '⅓': .33, '⅔': .67 };
  const whole = s => s.replace(/(\d+)[\s-]*(\d)\s*[\/⁄]\s*(\d)(?=\s*-?\s*(?:hours?|hrs?|uur|min))/gi, (a, n, x, y) => String(Math.round((+n + x / y) * 100) / 100)).replace(/(\d*)\s*([½¼¾⅓⅔])/g, (a, n, f) => String((+n || 0) + PART[f]));
  const mins = t => { const s = whole(t); const h = s.match(/(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to)\s*\d+(?:[.,]\d+)?)?\s*(?:hours?|hrs?|uur)\b/i), m = s.match(/(\d+)(?:\s*(?:-|–|to|tot)\s*\d+)?\s*(?:minutes?|minuten|mins?)\b/i); return Math.round((h ? parseFloat(h[1].replace(',', '.')) * 60 : 0) + (m ? +m[1] : 0)); };
  function ovenTemps(s) {
    const t = warm(s), out = []; let fan = 0;
    for (const m of t.matchAll(/(fan(?: oven)?(?: at)?\s*)?\b(\d{3})(?:–(\d{3}))?\s*(?:°|º|˚|o|deg(?:rees?)?)?\s*(?:C\b|celsius)/gi)) { const n = +m[2]; if (n < 110 || n > 275 || NOTOVEN.test(t.slice(Math.max(0, m.index - 60), m.index))) continue; if (m[1]) fan = n; else out.push(n); }
    return { temp: out[0] || (fan ? fan + 20 : 0), fan };
  }
  // For each step: the setting that applies there, with the time when the step gives one.
  function oven(steps) {
    let cur = null; let stages = false; const out = steps.map(s => { const t = s.text || '', hot = HOT.test(t.replace(/dutch oven/gi, '')) && !/air ?fry/i.test(t); if (hot) { const x = ovenTemps(t); if (x.temp) cur = x; }
      if (!hot || !cur) return null; const only = t.split(/(?<=[.!])\s+/).filter(p => /\b(bake|roast|broil|oven|cook)\b/i.test(p) && !/preheat|pre-heat|heat (?:the|your) oven|remove|take .{0,20}out|rest\b|minutes before|\b(check|additional|another|extra|longer|again)\b/i.test(p)).map(mins).find(n => n > 0); const change = /\b(lower the|reduce|turn (?:it |the (?:oven|heat) )?(?:down|up)|increase|raise) (?:the )?[^.]{0,40}\d{3}/i.test(t); if (change) stages = true; return { ...cur, minutes: change ? 0 : only || 0 }; }); // two stages in one step: the time is yours to set
    const first = out.find(Boolean) || null, main = stages && first ? { ...first, minutes: 0 } : out.find(x => x && x.minutes >= 5) || first; return { steps: out, main };
  }
  // ---------- ingredients inside a step ----------
  const stem = w => w.replace(/(?:ies)$/, 'y').replace(/(oes)$/, 'o').replace(/([^s])s$/, '$1');
  const words = s => T.norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(stem);
  const SMALL = new Set('fresh dried ground chopped large small medium whole of and or the a for to taste extra virgin low sodium unsalted salted plain all purpose boneless skinless freshly grated sliced minced diced raw cooked hot cold warm baby ripe red green yellow white black brown dark light sweet'.split(' '));
  function inSteps(ingredients, steps) {
    const list = ingredients.map((i, n) => ({ i, n })).filter(x => !('head' in x.i) && (x.i.en || x.i.nl)).map(x => {
      const names = [x.i.en, x.i.nl, ...P.matches(x.i).flatMap(m => [m.en, m.nl])].filter(Boolean).map(words).filter(w => w.length);
      const heads = new Set(names.map(w => w.filter(y => !SMALL.has(y))).filter(w => w.length).map(w => w[w.length - 1]).filter(w => w.length > 2));
      return { ...x, names, heads };
    });
    const uses = new Map(); for (const x of list) for (const h of x.heads) uses.set(h, (uses.get(h) || 0) + 1);
    const has = (hay, w) => (' ' + hay.join(' ') + ' ').includes(' ' + w.join(' ') + ' ');
    const out = steps.map(s => { const hay = words(s.text || s);
      return list.filter(x => x.names.some(w => w.length > 1 && has(hay, w)) || [...x.heads].some(h => uses.get(h) === 1 && hay.includes(h)) ||
        x.names.some(w => { const k = w.filter(y => !SMALL.has(y)); return k.length > 1 && has(hay, k.slice(0, 1)) && k[0].length > 3 && list.every(o => o === x || !o.names.some(z => z.includes(k[0]))); })).map(x => x.n); });
    const n = new Map(); out.flat().forEach(x => n.set(x, (n.get(x) || 0) + 1));
    return out.map(xs => xs.map(x => ({ n: x, times: n.get(x) })));
  }
  // ---------- what a recipe is mainly about ----------
  // Meat and fish count whenever they are in it, but stock and seasoning do not. Vegetables, pasta and rice count when they are in the name or there is a lot of them.
  const MAINS = [
    ['chicken', 'Chicken', /^(?:chicken|chicken (?:breasts?|thighs?|wings?|legs?|drumsticks?|mince|tenders?)|whole chicken|rotisserie chicken|minced chicken)$/, /\b(chicken|kip|wings|shish taouk)\b/i, 1],
    ['beef', 'Beef', /^(?:beef|minced beef|steaks?|beef .*|ground sirloin|oxtail)$/, /\b(beef|steak|ribeye|brisket|stroganoff|pot roast|picadillo)\b/i, 1],
    ['pork', 'Pork', /^(?:pork.*|pulled pork|sausages|spare ribs)$/, /\b(pork|ribs|sausage|ham|bacon)\b/i, 1],
    ['lamb', 'Lamb', /^(?:lamb.*|minced lamb)$/, /\blamb\b/i, 1],
    ['turkey', 'Turkey', /^(?:turkey.*|minced turkey)$/, /\bturkey\b/i, 1],
    ['fish', 'Fish', /^(?:salmon|smoked salmon|tuna|cod|sea bass|halibut|white fish|fish|redfish|snapper|haddock|trout|mackerel|sardines|herring|redfish fillets)$/, /\b(fish|salmon|tuna|cod|halibut|redfish|snapper|yellowtail)\b/i, 1],
    ['seafood', 'Shrimp and seafood', /^(?:shrimps?|prawns?|crab|crab meat|mussels?|squid|scallops?|lobster|seafood)$/, /\b(shrimps?|prawns?|crab|seafood|mussels?)\b/i, 1],
    ['eggs', 'Eggs', /^eggs$/, /\b(eggs?|omelette|frittata)\b/i, 0, 4],
    ['tofu', 'Tofu', /^tofu$/, /\btofu\b/i, 1],
    ['beans', 'Beans and lentils', /^(?:.*lentils|chickpeas|.*beans|split peas|dal|edamame)$/, /\b(beans?|lentils?|chickpeas?|dal|hummus|falafel|split pea|edamame)\b/i, 1],
    ['potatoes', 'Potatoes', /^(?:potatoes)$/, /\b(potato(?:es)?|gnocchi|chips|fries|raclette)\b/i, 0, 3],
    ['sweetpotato', 'Sweet potato and pumpkin', /^(?:sweet potatoes|pumpkin|butternut squash|squash)$/, /\b(sweet potato(?:es)?|pumpkin|butternut|squash)\b/i, 0, 1],
    ['mushrooms', 'Mushrooms', /^(?:.*mushrooms)$/, /\bmushrooms?\b/i, 0, 4],
    ['pasta', 'Pasta and noodles', /^(?:pasta|.*noodles|spaghetti|macaroni|lasagne.*|rotini|penne|linguine|tagliatelle|fettuccine)$/, /\b(pasta|noodles?|spaghetti|macaroni|mac and cheese|lasagn[ae]|see ew)\b/i, 1],
    ['rice', 'Rice', /^(?:.*\brice|rice)$/, /\brice\b(?! wine)/i, 1],
    ['quinoa', 'Quinoa and grains', /^(?:quinoa|bulgur|couscous|.*couscous|farro|barley)$/, /\b(quinoa|bulgur|couscous|farro)\b/i, 1],
    ['tomatoes', 'Tomatoes', /^(?:tomatoes|cherry tomatoes)$/, /\btomato(?:es)?\b/i, 0, 4],
    ['aubergine', 'Aubergine', /^aubergine$/, /\b(aubergines?|eggplants?|baba)\b/i, 0, 1],
    ['courgette', 'Courgette', /^courgette$/, /\b(courgettes?|zucchini)\b/i, 0, 2],
    ['spinach', 'Spinach and kale', /^(?:spinach|kale)$/, /\b(spinach|kale)\b/i, 0, 9],
    ['cheese', 'Cheese', /^(?:feta|halloumi|goat cheese|ricotta|cream cheese|mozzarella|paneer|cheddar|gruyere)$/, /\b(cheese|feta|halloumi|ricotta|paneer|raclette|brie)\b/i, 0, 99]
  ];
  const NOTFOR = { chicken: /\b(rub|spice mix|seasoning|dry rub)\b/i };
  function mains(r, names) { // names: the master ingredients in it
    const lots = new Map();
    for (const i of r.ingredients) if (!('head' in i)) { const m = P.matches(i)[0]; if (!m) continue; const n = Math.max(0, ...T.numbers(i.amount)), g = i.unit === 'kg' ? n * 1000 : i.unit === 'lb' ? n * 453 : i.unit === 'oz' ? n * 28 : i.unit === 'cup' ? n * 130 : i.unit === 'g' ? n : 0; lots.set(m.en.toLowerCase(), { g, n: i.unit ? 0 : n }); }
    const title = r.title.replace(/\([^)]*\)/g, '');
    return MAINS.filter(([k, , ing, name, any, many]) => {
      if (NOTFOR[k] && NOTFOR[k].test(title)) return false;
      if (name.test(k === 'potatoes' ? title.replace(/sweet potato\w*/gi, '') : title)) return true;
      if (['Drink', 'Dessert', 'Bread'].includes(r.category)) return false;
      const on = names.filter(x => ing.test(x)); if (!on.length) return false;
      return any ? true : on.some(x => { const l = lots.get(x); return l && (l.g >= 220 || l.n >= many); });
    }).map(m => m[0]);
  }
  // ---------- a guest menu: when to start each dish so all are ready together ----------
  function schedule(recipes, at) {
    const timed = recipes.filter(r => r.minutes).map(r => ({ r, start: new Date(at.getTime() - r.minutes * 60000) })).sort((a, b) => a.start - b.start);
    return { timed, untimed: recipes.filter(r => !r.minutes) };
  }
  // ---------- days ----------
  const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const monday = d => plus(d, -((d.getDay() + 6) % 7));
  const from = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  root.Kitchen = { mins, oven, MAINS, mains, amount, canMetric, warm, inSteps, schedule, iso, plus, monday, from };
})(typeof window === 'undefined' ? globalThis : window);
