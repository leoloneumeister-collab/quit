{
const token = location.hash.slice(1);
const box = {}; try { box.id = localStorage.mitId ||= crypto.randomUUID(); box.name = localStorage.mitName || ''; } catch { box.id = crypto.randomUUID(); box.name = ''; }
let joined = false, map, dot, ring, first = true, ui, mode = '', audio, alarmed = '', gone = false, timer;

function join(d) {
  mode = 'join';
  const form = el('form', field('Dein Vorname', 'name', { value: box.name, autocomplete: 'given-name', maxLength: 30 }), el('button.btn', { type: 'submit' }, 'Ich schaue mit'));
  form.onsubmit = e => { e.preventDefault(); box.name = form.elements.name.value.trim(); if (!box.name) return; try { localStorage.mitName = box.name; } catch {}
    joined = true; try { audio = new AudioContext(); audio.resume(); } catch {} poll(); };
  render(el('h1', `${d.name} läuft nach Hause`), el('p', 'Sag kurz Bescheid, dass du mitschaust. Dann ist sie nicht allein.'), form);
}
function live() {
  mode = 'live';
  ui = { h: el('h1'), pos: el('p'), warn: el('p.err', { hidden: true }), call: el('a.btn', { href: 'tel:112', hidden: true }, '112 anrufen') };
  ui.warn.setAttribute('role', 'alert');
  ui.maps = el('a.btn.line', { target: '_blank', rel: 'noopener noreferrer', hidden: true }, 'Karte groß öffnen');
  render(ui.h, ui.pos, ui.warn, ui.call, ui.maps, el('p.hint', 'Lass diese Seite offen und den Ton an. Nur dann hörst du, wenn etwas ist.'));
}
function end(title, text) { mode = 'end'; gone = true; clearTimeout(timer); document.body.className = 'watch done'; document.title = title; render(el('h1', title), el('p', text), el('a.quiet', { href: '/' }, 'Was ist Bisgleich?')); }
function ringBell() {
  navigator.vibrate?.([400, 150, 400]); if (!audio) return; audio.resume?.();
  for (const [t, f] of [[0, 880], [.25, 660], [.5, 880]]) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.3, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + t + .22); o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .24); }
}
function show(d) {
  if (d.state === 'arrived') return end(`${d.name} ist zu Hause`, `Angekommen um ${clock(d.closed)}. Danke fürs Mitschauen.`);
  if (d.state === 'ended') return end('Dieser Weg ist beendet', `${d.name} hat nicht bestätigt, dass sie angekommen ist. Frag am besten kurz nach.`);
  if (!joined) { if (mode !== 'join') join(d); } else {
    if (mode !== 'live') live();
    const help = d.state === 'help', old = !d.pos || d.pos.age > 90;
    document.body.classList.toggle('help', help);
    const h = help ? `${d.name} braucht Hilfe` : `${d.name} ist unterwegs`; if (ui.h.textContent !== h) ui.h.textContent = h;
    ui.pos.textContent = `Geplante Ankunft ${clock(d.due)}. ` + (d.pos ? `Standort ${ago(d.pos.age)}.` : 'Noch kein Standort.');
    const w = help ? 'Ruf sie an. Erreichst du sie nicht, wähl 112 und nenn den Standort.' : d.late ? `${d.name} sollte schon da sein. Ruf sie an.` : old ? 'Es kommt kein neuer Standort. Vielleicht ist ihr Handy gesperrt, leer oder ohne Netz. Frag kurz nach.' : '';
    if (ui.warn.textContent !== w) ui.warn.textContent = w; ui.warn.hidden = !w; ui.call.hidden = !help;
    const kind = help ? 'help' : d.late ? 'late' : old && d.pos ? 'old' : '';
    if (kind === 'help' || kind && kind !== alarmed) ringBell(); alarmed = kind;
    document.title = w ? `Achtung: ${h}` : h;
    if (d.pos) { ui.maps.hidden = false; ui.maps.href = `https://www.openstreetmap.org/?mlat=${d.pos.lat}&mlon=${d.pos.lng}#map=17/${d.pos.lat}/${d.pos.lng}`; }
  }
  if (d.pos && window.L) {
    const p = [d.pos.lat, d.pos.lng];
    if (!map) { map = L.map('map', { zoomControl: false }).setView(p, 16); L.control.zoom({ position: 'topright' }).addTo(map); map.attributionControl.setPosition('topleft').setPrefix('');
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
      ring = L.circle(p, { radius: d.pos.acc, color: '#c2185b', weight: 1, fillOpacity: .12 }).addTo(map); dot = L.marker(p, { icon: L.divIcon({ className: 'dot', iconSize: [26, 26] }), alt: 'Standort', keyboard: false }).addTo(map); }
    dot.setLatLng(p); ring.setLatLng(p).setRadius(d.pos.acc);
    if (first || !map.getBounds().pad(-.15).contains(p)) map.panTo(p); first = false;
  }
}
async function poll() {
  clearTimeout(timer); if (gone) return;
  try { show(await api('watch', { token, id: box.id, name: joined ? box.name : '' })); }
  catch (e) { if (e.status === 404) return end('Link nicht mehr gültig', e.message + ' Frag nach einem neuen.');
    if (mode === 'live') { ui.warn.textContent = 'Du hast gerade keine Verbindung. Der Standort ist nicht aktuell.'; ui.warn.hidden = false; } else if (!mode) render(el('h1', 'Einen Moment'), el('p', e.message)); }
  if (!gone) { clearTimeout(timer); timer = setTimeout(poll, 6000); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
if (token) poll(); else end('Hier fehlt der Link', 'Öffne genau den Link, den du bekommen hast.');
}
