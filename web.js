// Reads the structured recipe most recipe websites include for search engines, plus step photos and YouTube links.
(function () {
  'use strict';
  const T = window.RecipeText;
  // Links the app never opens or shows as a link. A reason, or '' when the link is fine.
  // Taken over or gone: checked by hand on 25 December 2026. Adverts and short links hide where they go.
  const GONE = /(^|\.)(thetypicaldad\.com|mahjongtilesgame\.org|dafnelikes\.com)$/, ADS = /(^|\.)(serving-sys\.com|idevaffiliate\.com|doubleclick\.net|googleadservices\.com|googlesyndication\.com|adnxs\.com|taboola\.com|outbrain\.com|popads\.net|propellerads\.com)$|^ads?(erver)?\d*\./, SHORT = /^(bit\.ly|tinyurl\.com|goo\.gl|t\.co|ow\.ly|is\.gd|cutt\.ly|rebrand\.ly|adf\.ly|shorturl\.at|rb\.gy|tiny\.cc|shorte\.st)$/;
  const host = link => { try { return new URL(link).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; } };
  function unsafe(link) { let u; try { u = new URL(link); } catch (e) { return ''; } const h = host(link); return GONE.test(h) ? 'the website is gone or was taken over' : ADS.test(h) ? 'an advert, not a recipe' : SHORT.test(h) ? 'a short link that hides where it goes' : u.username || /^[\d.]+$/.test(h) || h.startsWith('[') || /(^|\.)xn--/.test(h) ? 'an unusual address' : ''; }
  function youtube(link) { // returns { id, start } or null
    let u; try { u = new URL(/^https?:/i.test(link || '') ? link : 'https:' + String(link || '').replace(/^(https?:)?/i, '')); } catch (e) { return null; }
    const host = u.hostname.replace(/^(www|m|music)\./, ''), p = u.pathname.split('/').filter(Boolean);
    let id = '';
    if (host === 'youtu.be') id = p[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = p[0] === 'watch' ? u.searchParams.get('v') : ['shorts', 'embed', 'live', 'v'].includes(p[0]) ? p[1] : '';
    if (!/^[\w-]{11}$/.test(id || '')) return null;
    const t = (u.searchParams.get('t') || u.searchParams.get('start') || '').match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    return { id, start: t ? (+t[1] || 0) * 3600 + (+t[2] || 0) * 60 + (+t[3] || 0) : 0 };
  }
  const list = x => x == null ? [] : Array.isArray(x) ? x : [x];
  const plain = h => { const d = new DOMParser().parseFromString(String(h == null ? '' : h).replace(/<(br|\/p|\/li|\/div)[^>]*>/gi, '\n'), 'text/html'); return d.body.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(); };
  const isType = (o, t) => o && list(o['@type']).some(x => String(x).toLowerCase() === t);
  function find(o, t, depth) {
    if (!o || typeof o !== 'object' || depth > 7) return null;
    if (isType(o, t)) return o;
    for (const v of Object.values(o)) { const f = find(v, t, (depth || 0) + 1); if (f) return f; }
    return null;
  }
  const mins = s => { const m = String(s || '').match(/^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?.*)?$/i); return m ? Math.round((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0)) : 0; };

  function read(html, base) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const abs = u => { try { const x = new URL(u, base); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
    const img = x => { for (const i of list(x)) { const u = typeof i === 'string' ? i : i && (i.url || i.contentUrl || i['@id']); if (typeof u === 'string' && abs(u)) return abs(u); } return ''; };
    let r = null;
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      let j; try { j = JSON.parse(s.textContent.replace(/[\u0000-\u001f]+/g, ' ')); } catch (e) { continue; }
      if ((r = find(j, 'recipe'))) break;
    }
    if (!r) return null;
    const steps = [];
    (function add(x) {
      for (const s of list(x)) {
        if (typeof s === 'string') plain(s).split('\n').forEach(t => { t = t.replace(/^\d{1,2}[.)]\s*/, '').trim(); if (t) steps.push({ text: t, image: '' }); });
        else if (s && s.itemListElement) { const head = isType(s, 'howtosection') && plain(s.name), n = steps.length; if (isType(s, 'howtostep') && !s.text) { const t = list(s.itemListElement).map(d => plain(typeof d === 'string' ? d : d.text)).filter(Boolean).join(' '); if (t) steps.push({ text: t, image: img(s.image) }); } else add(s.itemListElement); if (head && steps[n]) steps[n].text = head.replace(/[.:]$/, '') + ': ' + steps[n].text; }
        else if (s) { const t = plain(s.text || s.description || s.name).replace(/\n/g, ' '); if (t) steps.push({ text: t, image: img(s.image) }); }
      }
    })(r.recipeInstructions);
    // Some sites show step photos on the page but leave them out of the structured part.
    const key = s => T.norm(s).replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 45);
    const src = i => { for (const a of ['data-src', 'data-lazy-src', 'data-original', 'src']) { const v = i.getAttribute(a); if (v && !/^data:|\.svg(\?|$)/i.test(v) && abs(v)) return abs(v); } const set = i.getAttribute('data-srcset') || i.getAttribute('srcset'); return set ? abs(set.trim().split(/\s+/)[0]) : ''; };
    const used = new Set(steps.map(s => s.image).filter(Boolean)), cover = img(r.image);
    if (steps.some(s => !s.image)) {
      const boxes = [...doc.querySelectorAll('li, [class*="step" i], [class*="instruction" i], [class*="stap" i]')].filter(b => b.querySelector('img')).map(b => ({ b, t: T.norm(b.textContent).replace(/[^\p{L}\p{N}]+/gu, '') }));
      const keys = steps.map(s => key(s.text));
      steps.forEach((s, i) => {
        if (s.image || keys[i].length < 12) return;
        const hit = boxes.filter(x => x.t.includes(keys[i]) && !keys.some((k, j) => j !== i && k !== keys[i] && k.length > 11 && x.t.includes(k))).sort((a, b) => a.t.length - b.t.length)[0];
        const u = hit && [...hit.b.querySelectorAll('img')].map(src).find(x => x && !used.has(x));
        if (u && u !== cover) { s.image = u; used.add(u); }
      });
    }
    const lines = list(r.recipeIngredient || r.ingredients).map(x => plain(x).replace(/\n/g, ' ')).filter(Boolean);
    const lang = T.language(lines.join('\n') + '\n' + steps.map(s => s.text).join('\n'));
    const vid = list(r.video).flatMap(v => typeof v === 'string' ? [v] : v ? [v.embedUrl, v.contentUrl, v.url] : []).concat([...doc.querySelectorAll('iframe')].map(f => f.getAttribute('src') || f.getAttribute('data-src'))).map(youtube).find(Boolean);
    const nu = r.nutrition && typeof r.nutrition === 'object' ? r.nutrition : null, num = k => { const m = String((nu || {})[k] ?? '').replace(',', '.').match(/\d+(?:\.\d+)?/); return m ? +m[0] : 0; }, mg = k => num(k) / (/mg|milligram/i.test(String((nu || {})[k] ?? '')) || num(k) > 20 ? 1000 : 1);
    const cal = nu && String(nu.calories ?? ''), kcal = !cal ? 0 : /kj/i.test(cal) && !/k?cal/i.test(cal) ? Math.round(num('calories') / 4.184) : num('calories');
    const food = kcal > 0 && num('proteinContent') + num('carbohydrateContent') + num('fatContent') > 0 ? { kcal, protein: num('proteinContent'), carbs: num('carbohydrateContent'), sugar: num('sugarContent'), fat: num('fatContent'), saturated: num('saturatedFatContent'), fibre: num('fiberContent'), salt: Math.round(mg('sodiumContent') * 25) / 10 } : null;
    const y = list(r.recipeYield).map(x => String(x).match(/\d+/)).find(Boolean);
    return {
      title: plain(r.name).replace(/\n/g, ' ').slice(0, 200) || 'Untitled recipe', servings: y ? Math.min(99, Math.max(1, +y[0])) : null,
      minutes: mins(r.totalTime) || mins(r.prepTime) + mins(r.cookTime) || null,
      ingredients: lines.map(l => T.ingredient(l, lang)), steps, image: cover, food, video_url: vid ? 'https://youtu.be/' + vid.id : ''
    };
  }
  const text = html => { const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('script,style,nav,footer,noscript,svg').forEach(x => x.remove()); return plain(d.body.innerHTML).slice(0, 60000); };
  window.RecipeWeb = { read, youtube, text, host, unsafe };
})();
