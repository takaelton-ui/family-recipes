// All feedback of the family apps. The one who decides sees everything and closes it; others see what they sent themselves.
(async function () {
  'use strict';
  const app = document.getElementById('app'), cfg = window.APP_CONFIG, sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey), h = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const KINDS = { idea: 'Idea', wrong: 'Something is wrong', question: 'Question', praise: 'Praise', other: 'Other' }, NAMES = { recipes: 'Our Recipes', library: 'Our Library', labels: 'Our Labels', home: 'Home', people: 'Who sees which app' };
  document.getElementById('back').onclick = () => { if (history.length > 1) history.back(); else location.href = '../home/'; };
  const say = html => { app.innerHTML = html; }, day = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), about = f => (NAMES[f.app] || f.app) + (f.page && f.page !== NAMES[f.app] ? ', ' + f.page : '');
  let rows = [], names = {}, pics = {}, admin = false, tab = 'open';
  async function load() {
    const [f, m] = await Promise.all([sb.from('feedback').select('*').order('created_at', { ascending: false }).limit(500), sb.rpc('my_apps')]);
    if (f.error) throw f.error; rows = f.data; admin = !!(m.data && m.data.admin);
    const ps = rows.map(f => f.photo).filter(Boolean); pics = {}; if (admin && ps.length) { const u = await sb.storage.from('feedback').createSignedUrls(ps, 3600); for (const x of u.data || []) if (x.signedUrl) pics[x.path] = x.signedUrl; }
    if (admin) { const p = await sb.from('members').select('user_id,name'); names = Object.fromEntries((p.data || []).map(x => [x.user_id, x.name])); }
  }
  const text = xs => 'Feedback on our family apps. Please go through these:\n\n' + xs.map((f, i) => `${i + 1}. [${KINDS[f.kind]}] ${about(f)} (${day(f.created_at)})\n${f.body}${f.link ? '\nLink: ' + f.link : ''}${f.photo ? '\n(There is a picture with this one.)' : ''}`).join('\n\n');
  function draw(note) {
    const xs = rows.filter(f => f.status === tab), n = rows.filter(f => f.status === 'open').length;
    say(`<div class="seg" role="group" aria-label="Which feedback"><button data-tab="open" aria-pressed="${tab === 'open'}">Open (${n})</button><button data-tab="done" aria-pressed="${tab === 'done'}">Done (${rows.length - n})</button></div>${note ? `<p role="status">${h(note)}</p>` : ''}${admin && tab === 'open' && xs.length ? '<button class="btn b" id="copy">Copy all open feedback for Claude</button>' : ''}
      ${xs.map(f => `<section data-id="${h(f.id)}"><h2>${KINDS[f.kind] || 'Other'}</h2><p class="soft">${h(about(f))}. ${admin ? h(f.who ? names[f.who] || 'Someone' : 'No name') + ', ' : ''}${day(f.created_at)}</p><p class="say">${h(f.body)}</p>${pics[f.photo] ? `<a href="${h(pics[f.photo])}" target="_blank" rel="noopener"><img class="shot" src="${h(pics[f.photo])}" alt="The picture that came with it"></a>` : f.photo ? '<p class="soft">With a picture</p>' : ''}${/^https?:\/\//i.test(f.link || '') ? `<p><a style="color:inherit;overflow-wrap:anywhere" href="${h(f.link)}" target="_blank" rel="noopener noreferrer">${h(f.link)}</a></p>` : ''}${admin ? `<label class="f">${f.who ? 'Answer to ' + h(names[f.who] || 'the sender') : 'Note for yourself: there is no name, so nobody receives it'}<textarea maxlength="2000">${h(f.answer)}</textarea></label><div class="two"><button class="btn" data-set="${f.status === 'open' ? 'done' : 'open'}">${f.status === 'open' ? 'Mark as done' : 'Open again'}</button><button class="btn b" data-set="">Save answer</button></div>` : f.answer ? `<p><b>Answer:</b> <span class="say">${h(f.answer)}</span></p>` : ''}</section>`).join('') || `<p>${tab === 'open' ? 'Nothing is open.' : 'Nothing is done yet.'}${rows.length ? '' : ' Tap Feedback on the right side of any app to send something.'}</p>`}`);
  }
  app.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) { tab = b.dataset.tab; return draw(); }
    if (b.id === 'copy') { try { await navigator.clipboard.writeText(text(rows.filter(f => f.status === 'open'))); draw('Copied. Paste it in the chat with Claude.'); } catch { draw('Copying is not allowed here.'); } return; }
    if (!('set' in b.dataset)) return; const s = b.closest('section'), f = rows.find(x => x.id === s.dataset.id), x = { answer: s.querySelector('textarea').value.trim() }; if (b.dataset.set) { x.status = b.dataset.set; x.done_at = x.status === 'done' ? new Date().toISOString() : null; }
    const label = b.textContent; b.disabled = true; b.textContent = 'Saving…'; let r; try { r = await sb.from('feedback').update(x).eq('id', f.id).select('id'); } catch (y) { r = { error: y }; } b.disabled = false; b.textContent = label; if (r.error || !r.data.length) { alertIn(s, 'Not saved. Check your connection and try again.'); return; } Object.assign(f, x); s.querySelector('[role=alert]')?.remove();
    if (!b.dataset.set) { // stay where you are, and say it right under the button
      let p = s.querySelector('.ok'); if (!p) { p = document.createElement('p'); p.className = 'ok'; p.setAttribute('role', 'status'); s.append(p); }
      p.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>' + (!x.answer ? 'Saved without an answer' : f.who ? 'Answer saved. ' + h(names[f.who] || 'The sender') + ' sees it when opening one of the apps.' : 'Answer saved, but the sender left no name, so nobody receives it.'); return;
    }
    draw(b.dataset.set === 'done' ? 'Marked as done. You find it under Done.' : 'It is open again.'); scrollTo(0, 0);
  };
  app.addEventListener('input', e => { const p = e.target.closest('section')?.querySelector('.ok'); if (p) p.remove(); });
  function alertIn(s, t) { let p = s.querySelector('[role=alert]'); if (!p) { p = document.createElement('p'); p.setAttribute('role', 'alert'); s.append(p); } p.textContent = t; }
  try { const { data } = await sb.auth.getSession(); if (!data.session) return say('<p>Sign in to Our Recipes first, then come back here.</p><p><a href="../" style="color:inherit">Our Recipes</a></p>'); await load(); draw(); }
  catch (e) { say(/PGRST205|schema cache|does not exist/.test((e.code || '') + e.message) ? '<p>The feedback list needs its update in Supabase first.</p>' : '<p role="alert">Could not load. Check your connection and try again.</p>'); }
})();
