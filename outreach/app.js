import * as L from './logic.js';
import { DEFAULTS, OPT_OUT } from './templates.js';

const STORE = 'outreach-v1';
const $ = s => document.querySelector(s);
const newProject = name => ({ name, leads: [], offer: { ...DEFAULTS } });
const state = JSON.parse(localStorage.getItem(STORE) || 'null')
  || { current: 0, projects: [newProject('Websites Berlin')], blocked: [], blockedNames: [] };
const project = () => state.projects[state.current];
const selected = new Set();

function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); }
  catch { alert('Could not save: browser storage is full. Download a backup now.'); }
}

// All lead data is untrusted: build nodes with textContent, never innerHTML.
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k !== null && k !== ''));
  return n;
}

const visible = () => {
  const q = $('#search').value.toLowerCase(), f = $('#filter').value;
  return project().leads.filter(l =>
    `${l.name} ${l.city} ${l.category} ${l.notes}`.toLowerCase().includes(q) &&
    (f !== 'nosite' || !l.website) && (f !== 'address' || L.hasAddress(l)) && (f !== 'phone' || l.phone));
};

function row(l) {
  const box = el('input', { type: 'checkbox', checked: selected.has(l.id), ariaLabel: `Select ${l.name}`,
    onchange: () => { box.checked ? selected.add(l.id) : selected.delete(l.id); } });
  const status = el('select', { onchange: () => { l.status = status.value; save(); stats(); } },
    ...L.STATUSES.map(s => el('option', { value: s, textContent: s })));
  status.value = l.status;
  const notes = el('input', { value: l.notes, onchange: () => { l.notes = notes.value; save(); } });
  const site = /^https?:\/\//i.test(l.website) ? l.website : l.website && `https://${l.website}`;
  const email = L.canEmail(l, state.blocked)
    ? el('button', { textContent: 'Email', onclick: () => mail(l) })
    : el('button', { textContent: 'Got a yes?', onclick: () => consent(l) });
  return el('tr', {},
    el('td', {}, box),
    el('td', {}, el('b', { textContent: l.name }), el('small', { textContent: l.category || '' }),
      site ? el('a', { href: site, target: '_blank', rel: 'noopener', textContent: 'website' }) : el('small', { textContent: 'no website listed' })),
    el('td', { textContent: [l.street, `${l.zip} ${l.city}`.trim()].filter(Boolean).join(', ') || '—' }),
    el('td', {}, l.phone && el('a', { href: `tel:${l.phone}`, textContent: l.phone }), el('small', { textContent: l.email }), email),
    el('td', {}, status),
    el('td', {}, notes),
    el('td', {}, el('button', { textContent: 'Block', title: 'They objected: never contact again', onclick: () => block(l) })));
}

function stats() {
  const all = project().leads;
  const n = (...s) => all.filter(l => s.includes(l.status)).length;
  const contacted = all.filter(l => l.status !== 'new').length;
  const replies = n('replied', 'meeting', 'won');
  $('#stats').replaceChildren(...[
    ['Leads', all.length], ['Contacted', contacted], ['Replies', replies],
    ['Response rate', contacted ? `${Math.round(100 * replies / contacted)}%` : '—'], ['Won', n('won')],
  ].map(([label, v]) => el('div', { className: 'stat' }, el('b', { textContent: v }), label)));
}

function render() {
  $('#project').replaceChildren(...state.projects.map((p, i) => el('option', { value: i, textContent: p.name })));
  $('#project').value = state.current;
  $('#rows').replaceChildren(...visible().map(row));
  $('#blocked').replaceChildren(...state.blockedNames.map(name => el('li', { textContent: name })));
  for (const k of Object.keys(DEFAULTS)) $(`#${k}`).value = project().offer[k];
  stats();
}

function block(l) {
  if (!confirm(`Never contact ${l.name} again? This removes it from all projects.`)) return;
  const keys = L.blockKeys(l);
  state.blocked.push(...keys);
  state.blockedNames.push(l.name);
  for (const p of state.projects) p.leads = p.leads.filter(x => !L.isBlocked(x, keys));
  selected.delete(l.id);
  save(); render();
}

function consent(l) {
  const email = prompt('Their email address:', l.email);
  if (!email) return;
  const how = prompt('How and when did they say yes to email? (e.g. "on the phone, asked me to send it")');
  if (!how) return;
  l.email = email.trim();
  l.consent = { how, date: new Date().toISOString() };
  save(); render();
}

const footer = l => L.fill(OPT_OUT, { source: l.source === 'OpenStreetMap' ? 'OpenStreetMap' : l.source || 'öffentlich zugänglichen Quellen' });

function mail(l) {
  const { subject, body, sender, contact } = project().offer;
  const text = `${L.fill(body, l)}\n\n${sender}\n${contact}\n\n${footer(l)}`;
  location.href = `mailto:${encodeURIComponent(l.email)}?subject=${encodeURIComponent(L.fill(subject, l))}&body=${encodeURIComponent(text)}`;
}

$('#letters').onclick = () => {
  const o = project().offer;
  const list = project().leads.filter(l => selected.has(l.id) && L.hasAddress(l));
  if (!list.length) return alert('Select at least one business with a full postal address.');
  if (/\[/.test(o.sender + o.contact)) return alert('Fill in your address and contact details on the Offer tab first.');
  if (list.length < selected.size) alert(`${selected.size - list.length} without a full address will be skipped.`);
  const date = new Date().toLocaleDateString('de-DE');
  $('#print').replaceChildren(...list.map(l => el('article', { className: 'letter' },
    el('div', { className: 'from', textContent: `${o.sender}\n${o.contact}\n\n${date}` }),
    el('div', { className: 'to', textContent: `${l.name}\n${l.street}\n${l.zip} ${l.city}` }),
    el('b', { textContent: L.fill(o.subject, l) }), `\n\n${L.fill(o.body, l)}`,
    el('footer', { textContent: footer(l) }))));
  print();
  if (confirm(`Mark ${list.length} as "letter sent"?`)) {
    list.forEach(l => { if (l.status === 'new') l.status = 'letter sent'; });
    selected.clear(); $('#all').checked = false;
    save(); render();
  }
};

document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('[data-view]').forEach(v => v.hidden = v.dataset.view !== b.dataset.tab);
});
$('#project').onchange = e => { state.current = +e.target.value; selected.clear(); save(); render(); };
$('#newProject').onclick = () => {
  const name = prompt('Project name');
  if (!name) return;
  state.current = state.projects.push(newProject(name)) - 1;
  selected.clear(); save(); render();
};
$('#search').oninput = $('#filter').onchange = () => { selected.clear(); $('#all').checked = false; render(); };
$('#all').onchange = e => { visible().forEach(l => e.target.checked ? selected.add(l.id) : selected.delete(l.id)); render(); };
for (const k of Object.keys(DEFAULTS)) $(`#${k}`).oninput = e => { project().offer[k] = e.target.value; save(); };

$('#place').append(...Object.keys(L.PLACES).map(p => el('option', { textContent: p })));
$('#category').append(...Object.keys(L.CATEGORIES).map(c => el('option', { textContent: c })));
$('#findForm').onsubmit = async e => {
  e.preventDefault();
  const button = e.target.querySelector('button'), msg = $('#findMsg');
  const target = project(), category = $('#category').value;
  button.disabled = true; msg.textContent = 'Searching…';
  try {
    const km = Math.min(10, Math.max(0.5, +$('#km').value || 2));
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST', body: new URLSearchParams({ data: L.overpassQuery(L.PLACES[$('#place').value], km, category) }),
    });
    if (!res.ok) throw new Error(`server said ${res.status}, try again in a minute`);
    const data = await res.json();
    if (data.remark) throw new Error('search too big, use a smaller radius');
    let found = L.fromOsm(data.elements, category);
    if ($('#noSite').checked) found = found.filter(l => !l.website);
    const added = L.addLeads(target.leads, found, state.blocked);
    target.leads.push(...added);
    save(); render();
    msg.textContent = `${added.length} new, ${added.filter(L.hasAddress).length} with a full address.`;
  } catch (err) {
    msg.textContent = `Search failed: ${err.message}`;
  }
  button.disabled = false;
};

$('#csv').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  const rows = L.parseCsv(await file.text()).map(r => ({
    name: r.name, category: r.category || '', street: r.street || '', zip: r.zip || '', city: r.city || '',
    phone: r.phone || '', email: r.email || '', website: r.website || '', source: r.source || '',
  }));
  const added = L.addLeads(project().leads, rows, state.blocked);
  project().leads.push(...added);
  save(); render();
  $('#csvMsg').textContent = `${added.length} of ${rows.length} rows imported.`;
  e.target.value = '';
};

function download(name, text) {
  const a = el('a', { href: URL.createObjectURL(new Blob([text])), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
}
$('#exportCsv').onclick = () => download(`${project().name}.csv`, L.toCsv(project().leads));
$('#backup').onclick = () => download('outreach-backup.json', JSON.stringify(state));
$('#restore').onchange = async e => {
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (!data.projects?.length || !Array.isArray(data.blocked)) throw new Error();
    if (!confirm('Replace everything with this backup? The do-not-contact list is kept.')) return;
    const blocked = [...new Set([...data.blocked, ...state.blocked])];
    const blockedNames = [...new Set([...data.blockedNames || [], ...state.blockedNames])];
    Object.assign(state, data, { current: 0, blocked, blockedNames });
    for (const p of state.projects) p.leads = p.leads.filter(l => !L.isBlocked(l, blocked));
    selected.clear(); save(); render();
  } catch { alert('That is not a backup file.'); }
  e.target.value = '';
};

render();
