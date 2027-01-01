{
const out = document.querySelector('#out');
out.onclick = () => busy(out, async () => { await api('admin/logout', {}); login(); });
function login() {
  out.hidden = true;
  const form = el('form', field('Passwort', 'password', { type: 'password', autocomplete: 'current-password' }), el('button.btn', { type: 'submit' }, 'Einloggen'));
  form.onsubmit = e => { e.preventDefault(); busy(form.querySelector('.btn'), async () => { await api('admin/login', { password: form.elements.password.value }); await load(); }, form); };
  render(el('h1', 'Prüfung'), form);
}
const REASONS = ['Das Foto ist nicht gut zu erkennen.', 'Bitte schwärze Nummern, Adresse und Unterschrift.', 'Wir konnten dich damit nicht bestätigen.'];
function person(u) {
  const act = (b, d) => busy(b, async () => { await api('admin/decide', { id: u.id, ...d }); await load(); }, box);
  const why = el('div', { hidden: true }, ...REASONS.map(r => el('button.btn.line', { onclick: e => act(e.currentTarget, { ok: false, reason: r }) }, r)));
  const box = el('div', el('h2', u.name), el('p', u.email), el('p.hint', 'Eingereicht ' + new Date(u.created).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })),
    el('button.btn', { onclick: e => act(e.currentTarget, { ok: true }) }, 'Bestätigen'), el('button.btn.line', { onclick: () => { why.hidden = !why.hidden; } }, 'Ablehnen'), why);
  why.style.gap = '8px'; why.style.display = 'grid';
  return el('section.person', el('img', { src: '/api/admin/image?id=' + u.id, alt: `Ausweis von ${u.name}` }), box);
}
async function load() {
  let d; try { d = await api('admin/users'); } catch (e) { if (e.status === 401) return login(); throw e; }
  out.hidden = false;
  render(el('h1', d.pending.length ? `${d.pending.length} offen` : 'Alles geprüft'), el('p.hint', 'Mit deiner Entscheidung wird das Bild gelöscht. Im Personalausweis steht kein Geschlecht, im Reisepass schon. Trans Frauen sind willkommen: Ein alter Name, ein geschwärzter Vorname oder ein anderer Geschlechtseintrag ist kein Grund zum Ablehnen.'),
    ...d.pending.map(person), el('button.btn.line', { onclick: e => busy(e.currentTarget, load) }, 'Neu laden'),
    d.approved.length > 0 && el('h2', `Bestätigt (${d.approved.length})`), ...d.approved.map(u => el('div.row', el('span', `${u.name}, ${u.email}`),
      el('button.quiet', { onclick: e => { const b = e.currentTarget; if (confirm(`${u.name} wirklich sperren?`)) busy(b, async () => { await api('admin/decide', { id: u.id, ok: false, reason: 'Dein Zugang wurde gesperrt.' }); await load(); }); } }, 'Sperren'))));
}
load().catch(fail);
}
