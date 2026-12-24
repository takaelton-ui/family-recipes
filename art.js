// Draws a table setting for recipes that have no photo. The dish follows the recipe's name and ingredients.
(function () {
  'use strict';
  const BG = { butter: '#FFCB47', tomato: '#E2502F', sky: '#8FC3E3', sage: '#A5C08A', plum: '#6B3357', peach: '#FFAD80', teal: '#2F7F86', sand: '#E9D3A6' };
  const f = n => +n.toFixed(1);
  function rng(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h / 4294967296; }; }
  const spots = (r, n, rad, cx, cy, draw) => Array.from({ length: n }, (_, i) => { const a = i * 2.39996 + r() * 0.7, d = rad * Math.sqrt((i + 0.6) / n); return draw(f(cx + Math.cos(a) * d), f(cy + Math.sin(a) * d), Math.floor(r() * 360), r); }).join('');
  const g = (x, y, a, s, inner) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${inner}</g>`;
  const leaf = (x, y, a, s, c) => g(x, y, a, s, `<path d="M0-9C6-5 6 4 0 9C-6 4-6-5 0-9z" fill="${c || '#3F7D3A'}"/><path d="M0-6V8" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>`);
  const sprig = (x, y, a, s, c) => g(x, y, a, s, `<path d="M0 16Q2 0 0-16" fill="none" stroke="${c || '#3F7D3A'}" stroke-width="2" stroke-linecap="round"/>` + [-12, -6, 0, 6].map(k => `<ellipse cx="-4" cy="${k}" rx="4" ry="2" transform="rotate(35 -4 ${k})" fill="${c || '#3F7D3A'}"/><ellipse cx="4" cy="${k - 2}" rx="4" ry="2" transform="rotate(-35 4 ${k - 2})" fill="${c || '#3F7D3A'}"/>`).join(''));
  const slice = (x, y, a, s, rind, flesh) => g(x, y, a, s, `<circle r="14" fill="${rind || '#F2B90F'}"/><circle r="11.500" fill="#FFF6C9"/>` + [0, 60, 120, 180, 240, 300].map(d => `<path transform="rotate(${d})" d="M0-1.500L4.600-8.500Q0-11.500-4.600-8.500z" fill="${flesh || '#FFDB4D'}"/>`).join(''));
  const berry = (x, y, s, c) => g(x, y, 0, s, `<circle r="6" fill="${c}"/><circle cx="-2" cy="-2" r="1.800" fill="#fff" opacity=".6"/>`);
  const plate = (r, c) => `<circle cx="103" cy="106" r="${r}" opacity=".16"/><circle cx="100" cy="100" r="${r}" fill="${c || '#fff'}"/><circle cx="100" cy="100" r="${r * 0.76}" fill="none" stroke="#14100C" stroke-opacity=".09" stroke-width="2"/>`;
  const cutlery = '<g fill="#fff"><path d="M7 62v23q0 8 5 10v46a3 3 0 0 0 6 0V95q5-2 5-10V62h-2.500v21h-3V62h-3v21h-3V62z"/><ellipse cx="185" cy="76" rx="8" ry="14"/><rect x="182" y="86" width="6" height="58" rx="3"/></g>';
  const bowl = (rim, fill) => `<circle cx="103" cy="107" r="69" opacity=".18"/><circle cx="100" cy="100" r="69" fill="${rim}"/><circle cx="100" cy="100" r="59" opacity=".16"/><circle cx="100" cy="101.500" r="57.500" fill="${fill}"/>`;

  const DISH = {
    soup(r, t) {
      const c = /pea|erwt|broccoli|courgette|spin/.test(t) ? '#8FAE4B' : /mushroom|champignon|potato|aardappel|leek|prei|onion|ui\b|chicken|kip/.test(t) ? '#E3B65C' : /beet|biet/.test(t) ? '#A8304F' : /tomato|tomaat|paprika|pepper/.test(t) ? '#D9432A' : '#E57A27';
      return [c === '#D9432A' ? 'sky' : 'teal', cutlery + bowl('#FFF7E8', c) + '<path d="M66 96c4-24 40-34 58-16 16 17 2 42-20 42-17 0-24-18-13-28 9-8 24-1 21 9" fill="none" stroke="#FFF3DC" stroke-width="7" stroke-linecap="round" opacity=".92"/>' +
        spots(r, 7, 44, 100, 104, (x, y, a) => g(x, y, a, 1, '<rect x="-5" y="-5" width="10" height="10" rx="2" fill="#B9762F"/><rect x="-5" y="-5" width="8" height="8" rx="2" fill="#E9B566"/>')) + leaf(112, 82, 40, 1.2) + leaf(121, 91, 95, 1) + leaf(106, 92, -20, .9)];
    },
    roast(r) {
      return ['sky', `<ellipse cx="103" cy="108" rx="84" ry="66" opacity=".16"/><ellipse cx="100" cy="101" rx="84" ry="66" fill="#fff"/><ellipse cx="100" cy="101" rx="68" ry="51" fill="none" stroke="#14100C" stroke-opacity=".09" stroke-width="2"/>` +
        spots(r, 11, 60, 100, 104, (x, y, a) => g(x, y, a, 1, '<ellipse rx="11" ry="8" fill="#D99A2E"/><ellipse cx="-2" cy="-2" rx="7" ry="4" fill="#F6CD6A"/>')) + slice(45, 111, 10, 1) + slice(154, 90, 30, .95) + slice(140, 134, 60, .8) +
        '<g><path d="M62 74q-9-10-3-17 7-6 15 3l12 14-12 13z" fill="#C9701F"/><path d="M138 74q9-10 3-17-7-6-15 3l-12 14 12 13z" fill="#C9701F"/><circle cx="56" cy="57" r="5" fill="#FFF3DC"/><circle cx="60" cy="52" r="5" fill="#FFF3DC"/><circle cx="144" cy="57" r="5" fill="#FFF3DC"/><circle cx="140" cy="52" r="5" fill="#FFF3DC"/><path d="M100 60c30 0 44 20 42 43-2 24-20 37-42 37s-40-13-42-37c-2-23 12-43 42-43z" fill="#D9822B"/><path d="M100 66c-3 22-3 44 0 68" fill="none" stroke="#A95A16" stroke-width="3" stroke-linecap="round"/><path d="M70 98c1-15 9-24 20-27" fill="none" stroke="#F8C878" stroke-width="7" stroke-linecap="round"/><path d="M59 104q-9 12 4 24 8-6 7-17zM141 104q9 12-4 24-8-6-7-17z" fill="#B9641B"/></g>' + sprig(72, 137, 70, 1) + sprig(126, 142, -65, .9)];
    },
    mash(r) {
      return ['tomato', cutlery + bowl('#FFF7E8', '#8FAF58') + spots(r, 26, 50, 100, 101, (x, y, a, q) => `<circle cx="${x}" cy="${y}" r="${f(7 + q() * 5)}" fill="${q() > .5 ? '#A5C26B' : '#C7D791'}"/>`) + spots(r, 16, 50, 100, 101, (x, y, a) => leaf(x, y, a, .7, '#416F2E')) +
        '<path d="M62 116Q98 154 140 104" fill="none" stroke="#7F2F1B" stroke-width="25" stroke-linecap="round"/><path d="M62 114Q98 150 139 102" fill="none" stroke="#B24E2B" stroke-width="19" stroke-linecap="round"/><path d="M66 111Q98 140 133 102" fill="none" stroke="#E08B5E" stroke-width="4" stroke-linecap="round"/><ellipse cx="92" cy="82" rx="17" ry="12" fill="#6E3A17"/><ellipse cx="88" cy="79" rx="8" ry="3.500" fill="#A9672F"/>'];
    },
    crumble(r) {
      return ['plum', '<rect x="31" y="47" width="144" height="118" rx="26" opacity=".25"/><path d="M22 84h12v34H22a8 8 0 0 1-8-8V92a8 8 0 0 1 8-8zM166 84h12a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8h-12z" fill="#F2F7FB"/><rect x="28" y="42" width="144" height="118" rx="26" fill="#F2F7FB"/><rect x="38" y="52" width="124" height="98" rx="18" fill="#B5702B"/>' +
        [[62, 72, 20], [138, 80, -30], [70, 128, 50], [130, 130, 10], [100, 66, 80]].map(([x, y, a]) => g(x, y, a, 1, '<path d="M-14 4Q0-16 14 4Q0-2-14 4z" fill="#F7E2A4" stroke="#C8402C" stroke-width="2"/>')).join('') +
        Array.from({ length: 105 }, () => { const x = 45 + r() * 110, y = 59 + r() * 84, k = r(); return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(2.5 + r() * 4)}" fill="${k > .66 ? '#F7CF83' : k > .33 ? '#E5A64B' : '#D08A35'}"/>`; }).join('') + '<circle cx="118" cy="100" r="17" fill="#FFF9EC"/><path d="M107 97a12 12 0 0 1 13-9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M103 108q6 13 16 8 12 4 15-8" fill="#FFF9EC"/>' + leaf(124, 88, 40, .9)];
    },
    pasta(r, t) {
      const sauce = /pesto|spin/.test(t) ? '#7DA043' : /cream|room|carbonara|cheese|kaas/.test(t) ? '#F3DDA6' : '#D2402A';
      return ['sage', cutlery + plate(68) + '<circle cx="100" cy="100" r="47" fill="#E9B948"/>' + Array.from({ length: 24 }, (_, i) => { const a = i * 15 + r() * 14, k = 14 + r() * 24; return `<path transform="rotate(${f(a)} 100 100)" d="M${f(100 - k)} 100a${f(k)} ${f(k * (.6 + r() * .5))} 0 0 1 ${f(k * 2)} 0" fill="none" stroke="${i % 3 ? '#FFDF87' : '#F7CB5C'}" stroke-width="4" stroke-linecap="round"/>`; }).join('') +
        `<path d="M72 98c-3-20 20-31 36-24 20 3 27 22 16 34-6 16-24 14-32 9-12 0-20-8-20-19z" fill="${sauce}"/>` + spots(r, 8, 20, 99, 97, (x, y, a, q) => `<circle cx="${x}" cy="${y}" r="${f(3 + q() * 3)}" fill="#8C2A1B" opacity=".75"/>`) + spots(r, 14, 40, 100, 100, (x, y, a) => g(x, y, a, 1, '<rect x="-3" y="-1" width="6" height="2" fill="#FFFBEA"/>')) + leaf(97, 86, -40, 1.5) + leaf(110, 90, 50, 1.4) + leaf(100, 101, 150, 1.3)];
    },
    salad(r) {
      return ['peach', cutlery + bowl('#6B3357', '#5D8B3A') + spots(r, 34, 50, 100, 101, (x, y, a, q) => leaf(x, y, a, f(1.5 + q() * .7), ['#7FB04A', '#A6CB62', '#4E8A3C', '#C3DC7C'][Math.floor(q() * 4)])) +
        spots(r, 6, 40, 100, 101, (x, y, a) => g(x, y, a, 1, '<circle r="10" fill="#D6362A"/><circle r="7.500" fill="#F0705A"/><path d="M0-6V6M-6 0H6" stroke="#FBD9C8" stroke-width="2"/>')) + spots(r, 5, 34, 106, 96, (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="#4F8F45"/><circle cx="${x}" cy="${y}" r="7.500" fill="#E3F0B8"/><circle cx="${x}" cy="${y}" r="3" fill="#C9DE8E"/>`) + '<g fill="none" stroke="#B0508F" stroke-width="2.500"><circle cx="82" cy="120" r="9"/><circle cx="122" cy="76" r="8"/></g>'];
    },
    rice(r) {
      return ['tomato', cutlery + bowl('#2F7F86', '#F3E6C4') + Array.from({ length: 120 }, () => { const a = r() * 6.283, d = 53 * Math.sqrt(r()); return g(f(100 + Math.cos(a) * d), f(101 + Math.sin(a) * d), Math.floor(r() * 180), 1, `<rect x="-4" y="-1.500" width="8" height="3" rx="1.500" fill="${r() > .45 ? '#fff' : '#FBD777'}"/>`); }).join('') +
        spots(r, 13, 44, 100, 101, (x, y) => berry(x, y, .75, '#5F9A3E')) + spots(r, 7, 40, 104, 98, (x, y, a) => g(x, y, a, 1, '<rect x="-6" y="-3.500" width="12" height="7" rx="2" fill="#E8542F"/>')) + leaf(100, 92, 20, 1.4) + leaf(110, 98, 80, 1.2)];
    },
    bread(r) {
      return ['teal', '<rect x="25" y="49" width="158" height="112" rx="16" opacity=".2"/><rect x="21" y="43" width="158" height="112" rx="16" fill="#D9A15A"/><path d="M30 66h140M30 98h140M30 130h140" stroke="#C48A43" stroke-width="2"/><circle cx="165" cy="58" r="6" fill="#2F7F86"/><path d="M42 98c0-26 24-38 48-38 26 0 46 14 46 38s-20 38-46 38c-24 0-48-12-48-38z" fill="#9A5520"/><path d="M42 94c0-24 24-36 48-36 26 0 46 14 46 36s-20 35-46 35c-24 0-48-11-48-35z" fill="#C97B34"/>' + [64, 84, 104].map(x => `<path d="M${x} 74q14 18 4 40" fill="none" stroke="#F6D79F" stroke-width="8" stroke-linecap="round"/>`).join('') + spots(r, 26, 40, 88, 94, (x, y) => `<circle cx="${x}" cy="${y}" r="1.400" fill="#fff" opacity=".7"/>`) + [0, 1].map(i => g(151, 88 + i * 28, 12 - i * 20, 1, '<path d="M-16 10V-4q-3-12 16-12T16-4v14q0 4-4 4h-24q-4 0-4-4z" fill="#A65F25"/><path d="M-12 9V-3q-2-9 12-9t12 9V9z" fill="#FBE6BC"/>')).join('')];
    },
    cake(r) {
      return ['peach', plate(72, '#FFF9EC') + '<g><circle cx="102" cy="104" r="52" opacity=".15"/><path d="M100 100L150 88A51 51 0 1 1 129 58z" fill="#7A3B22"/><path d="M100 96L147 85A48 48 0 1 1 127 56z" fill="#FFE9EE"/><path d="M100 96v7l50-12v-6z" fill="#C98A45"/></g>' + Array.from({ length: 11 }, (_, i) => { const a = (i * 27 + 8) * Math.PI / 180, x = f(98 + Math.cos(a) * 37), y = f(97 + Math.sin(a) * 37); return `<circle cx="${x}" cy="${y}" r="7" fill="#fff"/>` + berry(x, y, .85, i % 2 ? '#D22F45' : '#40397A'); }).join('') + leaf(87, 90, -30, 1.1) + leaf(98, 84, 40, 1) + berry(91, 99, 1.200, '#D22F45')];
    },
    fish(r) {
      return ['teal', '<ellipse cx="103" cy="107" rx="86" ry="60" opacity=".18"/><ellipse cx="100" cy="100" rx="86" ry="60" fill="#fff"/><ellipse cx="100" cy="100" rx="70" ry="46" fill="none" stroke="#14100C" stroke-opacity=".09" stroke-width="2"/>' + slice(62, 128, 0, 1) + slice(86, 135, 25, .9) + '<path d="M36 100c18-32 68-38 98-10l24-18c4 10 2 20-3 28 5 8 7 18 3 28l-24-18c-30 28-80 22-98-10z" fill="#E9785A"/><path d="M44 98c18-22 56-26 84-8" fill="none" stroke="#FBC2AC" stroke-width="6" stroke-linecap="round"/><path d="M72 82q9 18 0 38M92 79q9 21 0 43M112 83q8 17 0 35" fill="none" stroke="#C2543A" stroke-width="3" stroke-linecap="round"/><circle cx="52" cy="95" r="4.500" fill="#fff"/><circle cx="52" cy="95" r="2.200" fill="#26190F"/>' + sprig(112, 72, 75, 1) + sprig(140, 131, -50, .9)];
    },
    pancakes(r) {
      const p = (x, y, k) => `<circle cx="${x}" cy="${y + 4}" r="${k}" fill="#A9651F"/><circle cx="${x}" cy="${y}" r="${k}" fill="#F2C271"/><circle cx="${x}" cy="${y}" r="${k - 5}" fill="#D98F3A"/>`;
      return ['sky', cutlery + plate(69) + p(92, 109, 41) + p(108, 104, 41) + p(98, 95, 42) + '<path d="M70 88c6-20 46-24 56-4 8 12-2 18-1 28 1 12-12 10-12 0 0-9-10-6-11 2-1 12-14 10-13-2 1-9-24-6-19-24z" fill="#8A3F12" opacity=".9"/><rect x="88" y="78" width="22" height="19" rx="4" transform="rotate(-12 99 87)" fill="#FFE58A"/><rect x="90" y="79" width="14" height="6" rx="3" transform="rotate(-12 97 82)" fill="#FFF6CC"/>' + berry(134, 126, 1.200, '#40397A') + berry(146, 114, 1, '#40397A') + berry(64, 131, 1.200, '#D22F45') + leaf(143, 128, 60, .9)];
    },
    juice(r, t) {
      const c = /beet|biet|berr|bes|grape/.test(t) ? '#B3315B' : /green|spinach|kale|groen/.test(t) ? '#7FA83C' : /melon|mango/.test(t) ? '#FF9E57' : '#F47C20';
      return ['sky', '<ellipse cx="106" cy="172" rx="50" ry="8" opacity=".16"/><path d="M122 18l14 4-26 90-8-2z" fill="#E2502F"/><path d="M60 48h80l-9 116a10 10 0 0 1-10 9H79a10 10 0 0 1-10-9z" fill="#fff" opacity=".55"/><path d="M64 70h72l-7 90a9 9 0 0 1-9 8H80a9 9 0 0 1-9-8z" fill="' + c + '"/><ellipse cx="100" cy="70" rx="36" ry="6" fill="#fff" opacity=".45"/><path d="M74 82l5 66" stroke="#fff" stroke-opacity=".6" stroke-width="6" stroke-linecap="round"/>' + slice(142, 50, 15, 1.5, c, '#FFD27A') + leaf(38, 158, 60, 1.6) + leaf(52, 166, 100, 1.3) + berry(160, 160, 1.6, c) + berry(174, 168, 1.2, c)];
    },
    book() {
      return ['sage', '<rect x="26" y="50" width="156" height="112" rx="8" opacity=".18"/><path d="M22 44h74q4 0 4 4v104H22a6 6 0 0 1-6-6V50a6 6 0 0 1 6-6zM178 44h-74q-4 0-4 4v104h78a6 6 0 0 0 6-6V50a6 6 0 0 0-6-6z" fill="#E2502F"/><path d="M26 38h62q12 0 12 10v98q0-8-12-8H26zM174 38h-62q-12 0-12 10v98q0-8 12-8h62z" fill="#FFF9EC"/><path d="M100 48v98" stroke="#E0CFB4" stroke-width="2"/><circle cx="60" cy="74" r="23" fill="#8FC3E3"/><circle cx="60" cy="74" r="17" fill="#fff"/><circle cx="60" cy="74" r="12" fill="#D9822B"/><path d="M40 110h40M40 120h28M118 60h40M118 72h40M118 84h30M118 100h40M118 112h40M118 124h22" stroke="#C9B79C" stroke-width="4" stroke-linecap="round"/><path d="M146 38h12v34l-6-6-6 6z" fill="#FFCB47"/>'];
    },
    stew(r) {
      return ['butter', '<circle cx="104" cy="108" r="70" opacity=".16"/><path d="M20 84h16v32H20a10 10 0 0 1-10-10V94a10 10 0 0 1 10-10zM164 84h16a10 10 0 0 1 10 10v12a10 10 0 0 1-10 10h-16z" fill="#1F5A60"/><circle cx="100" cy="100" r="69" fill="#2F7F86"/><circle cx="100" cy="100" r="60" fill="#1F5A60"/><circle cx="100" cy="101" r="57" fill="#B5451F"/><path d="M52 92c4-20 22-36 44-37" fill="none" stroke="#E2814F" stroke-width="4" stroke-linecap="round"/>' +
        spots(r, 11, 45, 100, 102, (x, y, a) => g(x, y, a, 1, '<rect x="-9" y="-7" width="18" height="14" rx="5" fill="#6E2E14"/><rect x="-7" y="-6" width="11" height="6" rx="3" fill="#A35530"/>')) + spots(r, 8, 40, 106, 96, (x, y) => `<circle cx="${x}" cy="${y}" r="7.500" fill="#F08A24"/><circle cx="${x}" cy="${y}" r="4" fill="#FFB85C"/>`) + spots(r, 6, 36, 94, 106, (x, y, a) => g(x, y, a, 1, '<rect x="-7" y="-6" width="14" height="12" rx="4" fill="#F7DC93"/>')) + leaf(96, 88, 30, 1.2) + leaf(108, 96, 100, 1.1) + leaf(94, 102, -60, 1)];
    }
  };
  const RULES = [
    ['soup', /soup|soep|broth|bouillon\b|bisque|chowder/], ['mash', /stamppot|mash|hutspot|puree/], ['juice', /juice|\bsap\b|smoothie|grapefruity|melon boost|garlic monster|beet cool/], ['pancakes', /oats|pancake|pannenkoek|poffer|waffle|wafel|crepe/],
    ['crumble', /crumble|pie\b|quiche|tart\b|taart\b|cobbler|ovenschotel|gratin|lasagn|casserole/], ['cake', /cake|cupcake|brownie|cookie|koek|muffin|dessert|pudding|cheesecake|gebak/],
    ['bread', /bread|brood|scone|\bbuns?\b|bol\b|focaccia|toast|sandwich|pizza|naan|roti|chapati/], ['pasta', /pasta|spaghetti|macaroni|penne|tagliatelle|noodle|noedel|pad thai|mac and cheese|mie\b|ravioli|gnocchi|carbonara|bolognese/],
    ['salad', /salad|salade|slaw|bowl/], ['stew', /stew|stoof|curry|chili|goulash|hachee|tagine|ragout|rendang|sadza|relish/], ['rice', /rice|rijst|risotto|paella|nasi|pilaf|biryani|jollof/],
    ['fish', /fish|\bvis|salmon|zalm|cod\b|kabeljauw|tuna|tonijn|prawn|garnal|bream|trout|mackerel|makreel/], ['roast', /roast|chicken|\bkip|turkey|kalkoen|duck|eend/]
  ];
  const BY_CAT = { Ideas: 'book', Drink: 'juice', Bread: 'bread', Breakfast: 'pancakes', Soup: 'soup', Sauce: 'soup', Salad: 'salad', Side: 'salad', Snack: 'salad', Dessert: 'cake' };
  const cache = new Map();
  function look(r) {
    const title = (r.title || '').toLowerCase(), more = (r.ingredients || []).map(i => (i.en || '') + ' ' + (i.nl || '')).join(' ').toLowerCase(), key = title + '|' + r.category + '|' + more;
    if (!cache.has(key)) {
      const kind = r.category === 'Ideas' ? 'book' : (RULES.find(x => x[1].test(title)) || [BY_CAT[r.category]])[0] || (RULES.slice(6).find(x => x[1].test(more)) || ['stew'])[0];
      const [bg, body] = DISH[kind](rng(title || 'recipe'), title);
      if (cache.size > 400) cache.clear();
      cache.set(key, { bg: BG[bg], dark: bg === 'plum' || bg === 'teal' || bg === 'tomato', svg: `<svg aria-hidden="true" viewBox="0 0 200 200"><path d="M-600-600h1400v1400h-1400z" fill="${BG[bg]}"/>${body}</svg>` });
    }
    return cache.get(key);
  }
  // Pictures for the example recipe's steps.
  const chicken = (c, d, hi) => `<path d="M62 74q-9-10-3-17 7-6 15 3l12 14-12 13zM138 74q9-10 3-17-7-6-15 3l-12 14 12 13z" fill="${d}"/><path d="M100 60c30 0 44 20 42 43-2 24-20 37-42 37s-40-13-42-37c-2-23 12-43 42-43z" fill="${c}"/><path d="M100 66c-3 22-3 44 0 68" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/><path d="M70 98c1-15 9-24 20-27" fill="none" stroke="${hi}" stroke-width="7" stroke-linecap="round"/>`;
  const SCENES = {
    potatoes: r => ['teal', '<rect x="-34" y="35" width="276" height="136" rx="18" opacity=".2"/><rect x="-40" y="28" width="276" height="136" rx="18" fill="#D9A15A"/><path d="M-30 60h256M-30 96h256M-30 132h256" stroke="#C48A43" stroke-width="2"/>' + [[-6, 70, 20], [34, 112, -30], [44, 60, 70], [82, 96, 10], [8, 134, 50], [76, 142, -15]].map(([x, y, a]) => g(x, y, a, 1.150, '<path d="M-19 8Q-15-14 0-15T19 8Q0 15-19 8z" fill="#A8743A"/><path d="M-16 6Q-12-11 0-12T16 6Q0 11-16 6z" fill="#FFE59A"/>')).join('') + '<path d="M126 56l74 26q14 8 6 17l-12 1-76-30z" fill="#E8EDF0"/><path d="M126 56l74 26q8 5 8 10L122 62z" fill="#fff"/><path d="M196 82l44 17a9 9 0 0 1-6 17l-42-16z" fill="#2A1712"/>'],
    season: r => ['peach', '<rect x="-24" y="38" width="196" height="140" rx="20" opacity=".18"/><rect x="-28" y="30" width="196" height="140" rx="20" fill="#41626B"/><rect x="-18" y="40" width="176" height="120" rx="13" fill="#587B84"/>' + g(-30, 0, 0, 1, chicken('#F6C9A4', '#DE9F76', '#FFE6D0')) + spots(r, 26, 36, 70, 100, (x, y, a) => g(x, y, a, 1, '<ellipse rx="2.800" ry="1.100" fill="#3F7D3A"/>')) + slice(8, 138, 20, 1) + sprig(134, 126, 40, 1.200) + '<circle cx="209" cy="79" r="30" opacity=".18"/><circle cx="205" cy="74" r="30" fill="#fff"/><circle cx="205" cy="74" r="23" fill="#D9B42E"/><path d="M190 70a16 16 0 0 1 14-12" fill="none" stroke="#FFF0A8" stroke-width="4" stroke-linecap="round"/>' + slice(204, 138, 60, 1.300)],
    oven: () => ['butter', '<rect x="-44" y="8" width="288" height="190" rx="14" fill="#2A1712"/><rect x="-44" y="8" width="288" height="34" rx="14" fill="#5B4338"/><g fill="#FFF6EE"><circle cx="-16" cy="25" r="8"/><circle cx="12" cy="25" r="8"/><circle cx="188" cy="25" r="8"/><circle cx="216" cy="25" r="8"/></g><rect x="70" y="16" width="60" height="18" rx="4" fill="#E2502F"/><rect x="-22" y="58" width="244" height="124" rx="10" fill="#C9501E"/><rect x="-12" y="68" width="224" height="104" rx="6" fill="#F08A2C"/><path d="M-12 84h224M-12 148h224" stroke="#7A2E10" stroke-width="3"/><rect x="20" y="126" width="160" height="22" rx="8" fill="#41626B"/><path d="M52 128c0-34 20-48 48-48s48 14 48 48z" fill="#D9822B"/><path d="M66 112c3-13 12-20 24-22" fill="none" stroke="#F8C878" stroke-width="6" stroke-linecap="round"/><path d="M146 118q18-14 26-4 4 8-8 10l-20 4z" fill="#B9641B"/><circle cx="174" cy="111" r="5" fill="#FFF3DC"/><g fill="#F6CD6A"><circle cx="34" cy="122" r="9"/><circle cx="166" cy="124" r="8"/></g>']
  };
  function scene(k) { if (!SCENES[k]) return ''; const [bg, body] = SCENES[k](rng(k)); return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 0 320 200" width="1280" height="800"><path d="M-600-600h1400v1400h-1400z" fill="${BG[bg]}"/>${body}</svg>`); }
  window.DishArt = { look, scene, kinds: Object.keys(DISH) };
})();
