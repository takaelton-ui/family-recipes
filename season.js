// Which recipes to put forward today: by feast day, season, weekday and the time of the month.
(function (root) {
  'use strict';
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1); }
  // Fruit and vegetables from Dutch soil or in the shops at their best, by month (0 = January). Names from the master list.
  const FRESH = [
    ['Leeks', 'Kale', 'Chicory', 'Brussels sprouts', 'Beetroot', 'Carrots', 'Oranges', 'Celeriac', 'Parsnips'], ['Leeks', 'Kale', 'Chicory', 'Brussels sprouts', 'Beetroot', 'Carrots', 'Oranges', 'Parsnips'], ['Leeks', 'Chicory', 'Spinach', 'Beetroot', 'Radishes', 'Carrots'],
    ['Asparagus', 'Spinach', 'Radishes', 'Rocket', 'Rhubarb', 'Spring onions'], ['Asparagus', 'Strawberries', 'Spinach', 'Radishes', 'Rhubarb', 'Lettuce'], ['Strawberries', 'Courgette', 'Peas', 'Lettuce', 'Cucumber', 'Asparagus', 'Broccoli'],
    ['Courgette', 'Tomatoes', 'Cherry tomatoes', 'Cucumber', 'Blueberries', 'Raspberries', 'Green beans'], ['Courgette', 'Tomatoes', 'Sweetcorn', 'Aubergine', 'Bell peppers', 'Peaches', 'Blueberries', 'Green beans'], ['Sweetcorn', 'Aubergine', 'Bell peppers', 'Mushrooms', 'Pears', 'Apples', 'Pumpkin'],
    ['Pumpkin', 'Mushrooms', 'Apples', 'Pears', 'Cauliflower', 'Beetroot', 'Leeks'], ['Pumpkin', 'Kale', 'Brussels sprouts', 'Mushrooms', 'Apples', 'Chicory', 'Leeks', 'Parsnips'], ['Kale', 'Brussels sprouts', 'Chicory', 'Leeks', 'Oranges', 'Beetroot', 'Pumpkin', 'Carrots']];
  const has = (r, tags) => r.tags.some(t => tags.includes(t.toLowerCase()));
  // points a recipe earns for a theme; 0 leaves it out
  const RULES = {
    christmas: r => (has(r, ['christmas']) ? 6 : 0) + (/turkey|roast|gravy|br[uû]l[eé]e|cranberr|salmon|verrine|dauphin|lyonnaise|ribs|stuffed|cognac|hollandaise|b[eé]arnaise|raclette|brie/i.test(r.title) ? 3 : 0),
    newyear: r => (/tapenade|dip|hummus|wings|satay|verrine|wrap|guacamole|baba|doughnut|skewer|raclette|garlic bread|chips|crackers/i.test(r.title) ? 3 : 0) + (r.category === 'Snack' ? 2 : 0),
    fresh: r => (['Salad', 'Soup'].includes(r.category) ? 3 : 0) + (has(r, ['juice', 'smoothie', 'quinoa']) ? 2 : 0),
    easter: r => (has(r, ['easter']) ? 6 : 0) + (/brioche|hot cross|lamb|egg|french toast|waffle|pancake|asparagus/i.test(r.title) ? 2 : 0),
    winter: r => (r.category === 'Soup' ? 3 : 0) + (has(r, ['slow cooker']) ? 3 : 0) + (/stew|stroganoff|curry|mash|roasted|rago|pulled|dal |gravy|lentil|butter chicken|mac and cheese/i.test(r.title) ? 2 : 0),
    spring: r => (/asparagus|pea|spinach|lemon|herb|quinoa|radish/i.test(r.title) ? 2 : 0) + (r.category === 'Salad' ? 1 : 0),
    summer: r => (has(r, ['bbq']) ? 3 : 0) + (r.category === 'Salad' ? 2 : 0) + (has(r, ['smoothie']) ? 1 : 0) + (/frozen|skewer|grilled|ginger ale|lemon/i.test(r.title) ? 1 : 0),
    autumn: r => (/mushroom|pumpkin|butternut|squash|chicory|apple|pear|harvest|ragout/i.test(r.title) ? 3 : 0) + (r.category === 'Soup' ? 2 : 0),
    weekend: r => (r.category === 'Bread' ? 3 : 0) + (r.category === 'Main' && r.minutes >= 90 ? 3 : 0) + (r.category === 'Dessert' ? 2 : 0)
  };
  function occasion(now) {
    const d = day(now), y = d.getFullYear(), m = d.getMonth(), n = d.getDate(), left = Math.round((day(easter(y)) - d) / 864e5);
    if (m === 11 && n >= 8 && n <= 26) return ['christmas', 'For the Christmas table'];
    if (m === 11 && n > 26) return ['newyear', 'For New Year\'s Eve'];
    if (m === 0 && n <= 20) return ['fresh', 'A fresh start'];
    if (left >= 0 && left <= 12) return ['easter', 'For Easter'];
    return m < 2 || m === 11 ? ['winter', 'Warm winter food'] : m < 5 ? ['spring', 'Spring on the table'] : m < 8 ? ['summer', 'Made for summer'] : ['autumn', 'Autumn favourites'];
  }
  // Breakfast until 12:00, lunch and brunch until 17:00, dinner after that.
  const MEALS = { breakfast: ['Breakfast ideas', 'Breakfast idea'], lunch: ['Lunch and brunch ideas', 'Lunch or brunch idea'], dinner: ['Dinner ideas', 'Dinner idea'] };
  const meal = now => { const h = now.getHours(); return h < 12 ? 'breakfast' : h < 17 ? 'lunch' : 'dinner'; };
  const LUNCH = /\b(wraps?|sandwich|toastie|tuna melt|bowls?|omelette|frittata|halloumi|flatbread pizza|french toast|scrambled|eggs? with|egg muffins|falafel)\b/i, PART = /homemade (pasta|italian sausage)|sausage$|jerky|\bwraps?\b|sandwich|toastie|tuna melt/i;
  const FITS = {
    breakfast: r => r.category === 'Breakfast' ? 3 : 0,
    lunch: r => has(r, ['lunch']) && r.category !== 'Breakfast' ? 4 : ['Salad', 'Soup'].includes(r.category) ? 3 : ['Main', 'Breakfast', 'Snack'].includes(r.category) && LUNCH.test(r.title) ? 3 : 0,
    dinner: r => r.category === 'Main' && !PART.test(r.title) && !has(r, ['lunch']) ? 3 : 0
  };
  const fits = (r, now) => FITS[meal(now)](r) > 0;
  // o: { score(r), lacks(r) or null, uses(r) -> names of master ingredients, photo(r) }
  function picks(recipes, now, o) {
    const seed = Math.floor(day(now) / 864e5), mix = r => { let h = seed; for (const c of String(r.id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h / 4294967296; };
    const taken = new Set(), rows = [], pool = recipes.filter(r => r.category !== 'Ideas' && r.ingredients.length);
    const add = (key, title, points, why) => {
      const xs = pool.filter(r => !taken.has(r.id) && !(o.recent && o.recent(r))).map(r => [r, points(r)]).filter(x => x[1] > 0).map(([r, p]) => [r, p + (o.photo(r) ? 1.5 : 0) + (o.score(r) || 0) / 2.5 + mix(r) * 2.5]).sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => x[0]);
      if (xs.length < 3) return; xs.forEach(r => taken.add(r.id)); rows.push({ key, title, why, recipes: xs });
    };
    const [k, t] = occasion(now); add(k, t, RULES[k]);
    const fresh = FRESH[now.getMonth()], named = {}; add('season', 'In season now', r => { const u = o.uses(r).filter(x => fresh.includes(x)); u.forEach(x => { named[x] = 1; }); return u.length * 2; }, '');
    const s = rows.find(x => x.key === 'season'); if (s) s.why = fresh.filter(x => s.recipes.some(r => o.uses(r).includes(x))).slice(0, 4).join(', ');
    if (o.frozen) add('freezer', 'With what is in the freezer', r => ['Sauce', 'Drink'].includes(r.category) ? 0 : o.frozen(r) * 4);
    if (o.lacks && now.getDate() >= 22) add('cupboard', 'End of the month: from our own cupboard', r => { const n = o.lacks(r); return n <= 4 && r.category !== 'Sauce' ? 6 - n : 0; }, 'Few things to buy');
    const w = now.getDay(), m = meal(now), late = m === 'dinner' && w > 0 && w < 6;
    if (w === 0 || w === 6) add('weekend', 'Time to cook this weekend', RULES.weekend);
    add('meal', MEALS[m][0], r => FITS[m](r) && FITS[m](r) + (late && r.minutes && r.minutes <= 35 ? 3 : 0));
    const at = rows.findIndex(x => x.key === 'meal'); if (at > 0) rows.unshift(rows.splice(at, 1)[0]);
    return rows;
  }
  root.Season = { picks, occasion, easter, meal, fits, MEALS };
})(typeof window === 'undefined' ? globalThis : window);
