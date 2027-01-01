/* Texte von Nutzerinnen kommen nur als Text ins Dokument, nie als HTML */
const view = document.querySelector('#view');
async function api(path, data) {
  let r;
  try { r = await fetch('/api/' + path, data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(20000) } : { signal: AbortSignal.timeout(20000) }); }
  catch { throw Object.assign(new Error('Keine Verbindung. Bitte prüfe dein Netz.'), { status: 0 }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Das hat nicht geklappt.'), { status: r.status });
  return d;
}
/* el('p.hint', 'Text') oder el('button.btn', {onclick}, 'Text', kind) */
function el(tag, ...rest) {
  const [t, ...cls] = tag.split('.'), n = document.createElement(t); if (cls.length) n.className = cls.join(' ');
  if (t === 'button') n.type = 'button';
  for (const r of rest) { if (r === null || r === false || r === undefined) continue; if (typeof r === 'object' && !(r instanceof Node)) Object.assign(n, r); else n.append(r); }
  return n;
}
function render(...nodes) {
  view.replaceChildren(...nodes.filter(Boolean));
  const h = view.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
function fail(e, where = view) { where.querySelector('.err')?.remove(); const p = el('p.err', e.message); p.setAttribute('role', 'alert'); where.append(p); p.scrollIntoView({ block: 'nearest' }); }
async function busy(b, fn, where) { b.disabled = true; try { await fn(); } catch (e) { fail(e, where); } finally { b.disabled = false; } }
const clock = d => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const ago = s => s < 10 ? 'gerade eben' : s < 90 ? `vor ${s} Sekunden` : s < 5400 ? `vor ${Math.round(s / 60)} Minuten` : `vor ${Math.round(s / 3600)} Stunden`;
function field(label, id, props) { const i = el('input', { id, name: id, required: true, ...props }); return el('label', label, i); }
