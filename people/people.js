// Who sees which app. Only the person marked as admin in public.members can read or change this; the database checks it.
(async function () {
  'use strict';
  const app = document.getElementById('app'), cfg = window.APP_CONFIG, sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  document.getElementById('back').onclick = () => { if (history.length > 1) history.back(); else location.href = '../library/'; };
  const say = html => { app.innerHTML = html; };
  const NOTE = { labels: 'No sign-in: this only takes it out of the menu' }, note = a => NOTE[a.id] || (/^https:\/\/claude\.ai\//.test(a.url) ? 'Also share the page with them in Claude' : '');
  async function draw(message, on) {
    const { data, error } = await sb.rpc('family_access');
    if (error) return say(/family_access/.test(error.message) ? '<p>Run family-access.sql in Supabase first.</p>' : `<p role="alert">${h(error.message)}</p>`);
    say(data.people.map(p => `<section><h2>${h(p.name)}</h2><p class="soft">${h(p.email)}</p>${p.admin ? '<p>Sees every app and decides for the others.</p>' : data.apps.map(a => `<label class="t"><span>${h(String(a.name).replace('Home label printer', 'Our Labels'))}${note(a) ? `<br><span class="soft">${note(a)}</span>` : ''}</span><input type="checkbox" data-p="${h(p.id)}" data-a="${h(a.id)}" aria-label="${h(p.name)} sees ${h(String(a.name).replace('Home label printer', 'Our Labels'))}"${p.apps.includes(a.id) ? ' checked' : ''}></label>`).join('')}</section>`).join('')
      + `<section><h2>Add someone</h2><p class="soft">First give them an account: in Supabase, open Authentication, Users, Add user, and fill in their email and a password. Then add the same email here. They see nothing until you tick an app.</p><form id="add"><label class="f">Name<input id="n" required maxlength="40" autocomplete="off"></label><label class="f">Email<input id="e" type="email" required autocomplete="off"></label><button class="btn">Add</button><p id="msg" role="status">${h(message || '')}</p></form></section>`);
    app.querySelectorAll('input[type=checkbox]').forEach(c => c.onchange = async () => { c.disabled = true; let r; try { r = await sb.rpc('family_set', { person: c.dataset.p, what: c.dataset.a, allowed: c.checked }); } catch (e) { r = { error: e }; } c.disabled = false; if (r.error) { c.checked = !c.checked; alertLine(c, 'Not saved. ' + r.error.message); } else alertLine(c, ''); });
    document.getElementById('add').onsubmit = async e => {
      e.preventDefault(); const b = e.target.querySelector('button'), m = document.getElementById('msg'), name = document.getElementById('n').value.trim(), mail = document.getElementById('e').value.trim(); b.disabled = true;
      let r; try { r = await sb.rpc('family_add', { mail, called: name }); } catch (x) { r = { error: x }; } b.disabled = false;
      if (r.error) { m.textContent = /NO_ACCOUNT/.test(r.error.message) ? 'There is no account with this email yet. Add it in Supabase first, under Authentication, Users.' : r.error.message; return; }
      await draw(`${name} is added. Tick their apps above.`);
    };
  }
  function alertLine(c, text) { const s = c.closest('section'); let p = s.querySelector('[role=alert]'); if (!p) { p = document.createElement('p'); p.setAttribute('role', 'alert'); s.append(p); } p.textContent = text; }
  try { const { data } = await sb.auth.getSession(); if (!data.session) return say('<p>Sign in to Our Library or Our Recipes first, then come back here.</p><p><a href="../library/" style="color:inherit">Our Library</a></p>'); await draw(); } catch { say('<p role="alert">Could not load. Check your connection and try again.</p>'); }
})();
