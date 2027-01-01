{
const out = document.querySelector('#out');
let geo = null, beat = null, lock = null, last = null, lastSent = 0, geoError = '', pendingHelp = false, cur = '';

function route(m) {
  out.hidden = !m;
  if (!m) { stop(); cur = ''; return auth(location.hash === '#neu'); }
  if (m.trip) return trip(m);
  stop(); cur = '';
  ({ new: upload, rejected: upload, pending, approved: home })[m.status](m);
}
const load = async () => { try { route(await api('me')); } catch (e) { if (e.status === 401) route(null); else { render(el('h1', 'Kein Netz'), el('p', e.message), el('button.btn', { onclick: load }, 'Noch einmal versuchen')); } } };
out.onclick = () => busy(out, async () => {
  if (cur === 'trip' && !confirm('Dein Weg läuft noch. Beim Ausloggen wird dein Standort nicht mehr gesendet. Trotzdem ausloggen?')) return;
  await api('logout', {}); location.hash = 'login'; route(null);
});

function auth(neu) {
  const form = el('form', { method: 'post' },
    neu && field('Vorname', 'name', { autocomplete: 'given-name', maxLength: 40 }),
    field('E-Mail', 'email', { type: 'email', autocomplete: 'username' }),
    field(neu ? 'Passwort, mindestens 10 Zeichen' : 'Passwort', 'password', { type: 'password', autocomplete: neu ? 'new-password' : 'current-password', minLength: neu ? 10 : 1 }),
    neu && el('label.check', el('input', { type: 'checkbox', id: 'woman', required: true }), 'Ich bin eine Frau (trans Frauen sind willkommen) und mindestens 18 Jahre alt.'),
    el('button.btn', { type: 'submit' }, neu ? 'Konto anlegen' : 'Einloggen'));
  form.onsubmit = e => { e.preventDefault(); const f = form.elements;
    busy(form.querySelector('.btn'), async () => route(await api(neu ? 'register' : 'login', { email: f.email.value, password: f.password.value, name: f.name?.value, woman: f.woman?.checked })), form); };
  render(el('h1', neu ? 'Schön, dass du da bist' : 'Willkommen zurück'), form,
    el('button.btn.line', { onclick: () => { location.hash = neu ? 'login' : 'neu'; } }, neu ? 'Ich habe schon ein Konto' : 'Neues Konto anlegen'),
    neu && el('p.hint', 'Merk dir dein Passwort gut. Zurücksetzen geht in der Testversion noch nicht.'));
}
addEventListener('hashchange', () => { if (out.hidden) auth(location.hash === '#neu'); });

function upload(m) {
  const file = el('input', { type: 'file', accept: 'image/*', id: 'ausweis' });
  const pick = el('label.btn.file', 'Foto auswählen', file);
  render(el('h1', m.status === 'rejected' ? 'Noch einmal, bitte' : `Hallo ${m.name}`),
    m.status === 'rejected' && el('p.box', m.reason),
    el('p', 'Zeig uns einmal deinen Ausweis oder Reisepass. Im nächsten Schritt schwärzt du alles, was wir nicht brauchen.'),
    el('p.box', 'Wir brauchen nur dein Foto und deinen Vornamen. Steht im Ausweis noch ein alter Name, ist das kein Problem. Schwärze ihn einfach.'), pick, remove());
  file.onchange = async () => {
    try { const f = file.files[0]; if (!f) return; const img = await createImageBitmap(f).catch(() => { throw new Error('Dieses Format geht leider nicht. Nimm ein JPG oder PNG.'); }); edit(m, img); } catch (e) { file.value = ''; fail(e); }
  };
}
function edit(m, img) {
  const s = Math.min(1, 1500 / Math.max(img.width, img.height)), c = el('canvas.edit'), x = c.getContext('2d'), boxes = [];
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Dein Ausweis. Zum Schwärzen mit dem Finger oder der Maus ziehen.');
  let from = null, now = null;
  const draw = () => {
    x.drawImage(img, 0, 0, c.width, c.height); x.fillStyle = '#000';
    for (const b of now ? [...boxes, now] : boxes) x.fillRect(...b);
    const t = `KOPIE · nur für Bisgleich · ${new Date().toLocaleDateString('de-DE')}`; let z = c.width / 18; x.font = `700 ${z}px sans-serif`; z *= Math.min(1, c.width * .92 / x.measureText(t).width);
    x.font = `700 ${z}px sans-serif`; x.textAlign = 'center'; x.lineWidth = z / 6; x.strokeStyle = '#fff'; x.fillStyle = '#c2185b';
    for (const y of [.5, .97]) { x.globalAlpha = y === .5 ? .5 : 1; x.strokeText(t, c.width / 2, c.height * y); x.fillText(t, c.width / 2, c.height * y); } x.globalAlpha = 1;
  };
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); from = at(e); };
  c.onpointermove = e => { if (!from) return; const p = at(e); now = [Math.min(from[0], p[0]), Math.min(from[1], p[1]), Math.abs(p[0] - from[0]), Math.abs(p[1] - from[1])]; draw(); };
  c.onpointerup = c.onpointercancel = () => { if (now && now[2] > 4 && now[3] > 4) boxes.push(now); from = now = null; draw(); };
  const ok = el('input', { type: 'checkbox', id: 'consent' });
  const send = el('button.btn', { onclick: () => busy(send, async () => {
    if (!ok.checked) throw new Error('Bitte stimme der Prüfung zu.');
    draw(); route(await api('id', { image: c.toDataURL('image/jpeg', .82).split(',')[1], consent: true }));
  }) }, 'Zur Prüfung senden');
  draw();
  render(el('h1', 'Alles andere schwärzen'), el('p', 'Zieh mit dem Finger über Ausweisnummer, Geburtsdatum, Adresse und Unterschrift. Foto und Vorname bleiben sichtbar. Einen alten Vornamen darfst du schwärzen.'), c,
    el('div.two', el('button.btn.line', { onclick: () => { boxes.pop(); draw(); } }, 'Zurück'), el('button.btn.line', { onclick: () => upload(m) }, 'Anderes Foto')),
    el('p.hint', 'Kannst du nicht ziehen? Lade ein Bild hoch, das du vorher geschwärzt hast.'),
    el('label.check', ok, el('span', 'Ich bin einverstanden, dass Bisgleich dieses Bild zur Prüfung ansieht. Danach wird es gelöscht.')), send);
}
function pending(m) {
  render(el('h1', 'Wir schauen kurz drüber'), el('p', `Danke, ${m.name}. Dein Ausweis ist angekommen. Sobald wir dich bestätigt haben, kannst du loslaufen.`),
    el('button.btn', { onclick: e => busy(e.currentTarget, async () => { const n = await api('me'); if (n.status === 'pending') throw new Error('Noch nicht. Schau später noch einmal vorbei.'); route(n); }) }, 'Status prüfen'), remove());
}
function home(m) {
  const set = el('fieldset.pick', el('legend', 'Wie viele Minuten brauchst du?'), ...[10, 20, 30, 60].map(n => el('label', el('input', { type: 'radio', name: 'min', value: n, checked: n === 20 }), String(n))));
  const go = el('button.btn', { onclick: () => busy(go, async () => {
    const pos = await new Promise((yes, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(yes, e => no(new Error(geoText(e))), { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }) : no(new Error('Dein Browser kann keinen Standort senden.')));
    last = pos; await api('trip', { minutes: +set.querySelector(':checked').value }); route(await push());
  }) }, 'Loslaufen');
  render(el('h1', `Bereit, ${m.name}?`), set, go, el('p.hint', 'Dein Handy fragt gleich nach deinem Standort. Lass Bisgleich unterwegs offen und den Bildschirm an, sonst kann der Browser nichts senden.'), remove());
}
const geoText = e => e.code === 1 ? 'Der Standort ist blockiert. Erlaube ihn in den Einstellungen deines Browsers und versuch es noch einmal.' : 'Dein Standort ist gerade nicht zu finden. Geh kurz ins Freie und versuch es noch einmal.';
const push = () => { lastSent = Date.now(); return api('position', { lat: last.coords.latitude, lng: last.coords.longitude, acc: last.coords.accuracy, age: Math.max(0, (Date.now() - last.timestamp) / 1000) }); };

function start() {
  if (beat) return;
  const got = p => { geoError = ''; last = p; if (Date.now() - lastSent > 8000) tick(); };
  geo = navigator.geolocation.watchPosition(got, e => { geoError = geoText(e); }, { enableHighAccuracy: true, maximumAge: 5000 });
  beat = setInterval(() => { navigator.geolocation.getCurrentPosition(p => { geoError = ''; last = p; }, () => {}, { enableHighAccuracy: true, timeout: 9000, maximumAge: 4000 }); tick(); }, 10000);
  wake();
}
function stop() { if (geo !== null) navigator.geolocation.clearWatch(geo); clearInterval(beat); geo = beat = null; last = null; geoError = ''; pendingHelp = false; lock?.release().catch(() => {}); lock = null; }
const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden && beat) { wake(); tick(); } });
let ticking = false;
async function tick() {
  if (ticking || !beat) return; ticking = true;
  try { if (pendingHelp) { await api('state', { state: 'help' }); pendingHelp = false; } const m = last ? await push() : await api('me'); if (!beat) return; m.trip ? paint(m) : route(m); }
  catch (e) { if (e.status === 401) route(null); else if (beat) status(e.status ? e.message : 'Kein Netz. Dein Standort kommt gerade nicht an. Wir versuchen es weiter.'); }
  finally { ticking = false; }
}
let ui;
const status = t => { if (ui && ui.warn.textContent !== t) { ui.warn.textContent = t; ui.warn.hidden = !t; } };
function trip(m) {
  if (cur !== 'trip') {
    cur = 'trip';
    const url = `${location.origin}/mit#${m.trip.token}`;
    ui = { h: el('h1'), who: el('p'), due: el('p.box'), warn: el('p.err', { hidden: true }), help: el('button.btn.dark'), call: el('a.btn', { href: 'tel:112', hidden: true }, '112 anrufen') };
    ui.warn.setAttribute('role', 'alert'); ui.who.setAttribute('role', 'status');
    const act = (b, state) => busy(b, async () => route(await api('state', { state })));
    const share = el('button.btn', { onclick: async () => {
      const text = `Ich laufe jetzt nach Hause. Schau mit, bis ich da bin: ${url}`;
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); share.textContent = 'Link kopiert'; setTimeout(() => { share.textContent = 'Link schicken'; }, 2500); } }
      catch (e) { if (e.name !== 'AbortError') prompt('Kopiere diesen Link:', url); }
    } }, 'Link schicken');
    ui.help.onclick = async () => {
      if (ui.state === 'help') return act(ui.help, 'active');
      pendingHelp = true; ui.call.hidden = false; ui.help.disabled = true;
      try { const n = await api('state', { state: 'help' }); pendingHelp = false; paint(n); } catch { status('Dein Hilferuf ist noch nicht angekommen. Ruf 112. Wir versuchen es weiter.'); } finally { ui.help.disabled = false; }
    };
    const home = el('button.btn', { onclick: () => busy(home, async () => { await api('state', { state: 'arrived' }); stop(); cur = ''; render(el('h1', 'Schön, dass du da bist.'), el('p', 'Deine Begleitung weiß Bescheid. Dein Standort ist gelöscht.'), el('button.btn', { onclick: load }, 'Fertig')); }) }, 'Ich bin da');
    render(ui.h, ui.who, ui.due, ui.warn, ui.call, share, home, el('div.two', el('button.btn.line', { onclick: e => busy(e.currentTarget, async () => route(await api('extend', {}))) }, '10 Min mehr'), ui.help),
      el('p.hint', 'Lass diese Seite offen und den Bildschirm an.'));
  }
  start(); paint(m);
}
function paint(m) {
  if (!m.trip || cur !== 'trip') return route(m);
  const t = m.trip, here = t.watchers.filter(w => w.here).map(w => w.name), late = new Date(t.due) < new Date(m.now), help = t.state === 'help';
  const put = (n, s) => { if (n.textContent !== s) n.textContent = s; };
  ui.state = t.state;
  put(ui.h, help ? 'Dein Hilferuf ist raus' : here.length ? 'Du bist nicht allein' : 'Schick deinen Link');
  put(ui.who, here.length ? `${here.join(', ')} ${here.length > 1 ? 'schauen' : 'schaut'} mit.` : help ? 'Gerade hat niemand den Link offen. Ruf 112 oder jemanden direkt an.' : t.watchers.length ? 'Gerade schaut niemand mit.' : 'Noch schaut niemand mit.');
  put(ui.due, late ? `Du wolltest um ${clock(t.due)} da sein. Brauchst du länger?` : `Geplante Ankunft: ${clock(t.due)}`);
  put(ui.help, help ? 'Alles gut' : 'Hilfe holen'); ui.call.hidden = !help;
  status(geoError || (t.age === null || t.age > 60 ? 'Dein Standort ist gerade nicht aktuell.' : ''));
}
function remove() {
  const b = el('button.quiet', { onclick: () => { if (confirm('Konto und alle Daten endgültig löschen?')) busy(b, async () => { await api('delete', {}); location.hash = 'neu'; route(null); }); } }, 'Konto löschen'); return b;
}
load();
}
