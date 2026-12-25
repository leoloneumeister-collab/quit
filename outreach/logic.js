// Pure functions: no DOM, so they can be tested with node.
export const STATUSES = ['new', 'letter sent', 'called', 'visited', 'replied', 'meeting', 'won', 'lost'];

export const CATEGORIES = {
  'Trades (craft)': ['["craft"]'],
  'Shops': ['["shop"]'],
  'Food & drink': ['["amenity"~"^(restaurant|cafe|bar|biergarten)$"]'],
  'Health': ['["amenity"~"^(dentist|doctors|veterinary)$"]', '["healthcare"="physiotherapist"]'],
  'Offices': ['["office"~"^(lawyer|tax_advisor|estate_agent|insurance|architect|accountant)$"]'],
  'Hotels & guesthouses': ['["tourism"~"^(hotel|guest_house)$"]'],
};

export const PLACES = {
  'Berlin Mitte': [52.520, 13.405], 'Berlin Prenzlauer Berg': [52.539, 13.424],
  'Berlin Neukölln': [52.477, 13.435], 'Berlin Spandau': [52.535, 13.200],
  'Berlin Köpenick': [52.446, 13.575], 'Berlin Zehlendorf': [52.434, 13.259],
  'Potsdam': [52.396, 13.058], 'Bernau': [52.679, 13.587], 'Oranienburg': [52.755, 13.242],
  'Falkensee': [52.560, 13.092], 'Königs Wusterhausen': [52.301, 13.633],
  'Teltow': [52.402, 13.270], 'Strausberg': [52.578, 13.887], 'Werder (Havel)': [52.379, 12.934],
};

export function overpassQuery([lat, lon], km, category) {
  const around = `(around:${Math.round(km * 1000)},${lat},${lon})`;
  const parts = CATEGORIES[category].map(f => `nwr["name"]${f}${around};`).join('');
  return `[out:json][timeout:60];(${parts});out center tags 1000;`;
}

export function fromOsm(elements, category) {
  return elements.filter(e => e.tags?.name).map(e => {
    const t = e.tags;
    return {
      name: t.name, category,
      street: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '),
      zip: t['addr:postcode'] || '', city: t['addr:city'] || '',
      phone: t.phone || t['contact:phone'] || '',
      email: t.email || t['contact:email'] || '',
      website: t.website || t['contact:website'] || t.url || '',
      source: 'OpenStreetMap',
    };
  });
}

export const hasAddress = l => !!(l.street && l.zip && l.city);

export const key = l => `${l.name}|${l.zip || l.city || l.phone || l.email}`.toLowerCase().replace(/\s+/g, '');

// Every identifier a blocked business can be recognised by.
export function blockKeys(l) {
  return [key(l), l.email?.trim().toLowerCase(), l.phone?.replace(/\D/g, ''),
    hasAddress(l) ? `${l.street}|${l.zip}`.toLowerCase().replace(/\s+/g, '') : ''].filter(Boolean);
}
export const isBlocked = (l, blocked) => blockKeys(l).some(k => blocked.includes(k));

export function addLeads(existing, incoming, blocked) {
  const seen = new Set(existing.map(key));
  const added = [];
  for (const l of incoming) {
    if (!l.name || seen.has(key(l)) || isBlocked(l, blocked)) continue;
    seen.add(key(l));
    added.push({ status: 'new', notes: '', consent: null, ...l, id: crypto.randomUUID() });
  }
  return added;
}

// Email is only allowed with a recorded opt-in (§ 7 UWG).
export const canEmail = (l, blocked) =>
  !!(l.email && l.consent?.date && l.consent?.how && !isBlocked(l, blocked));

export const fill = (tpl, data) => tpl.replace(/\{(\w+)\}/g, (m, k) => data[k] ?? m);

export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split('\n')[0];
  const sep = first.split(';').length > first.split(',').length ? ';' : ',';
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell);
  const head = rows.shift().map(h => h.trim().toLowerCase());
  return rows.filter(r => r.some(Boolean))
    .map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

export function toCsv(leads) {
  const cols = ['name', 'category', 'street', 'zip', 'city', 'phone', 'email', 'website', 'status', 'notes', 'source'];
  // A leading = + - @ would run as a formula in Excel.
  const esc = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  return [cols.join(','), ...leads.map(l => cols.map(c => esc(l[c])).join(','))].join('\n');
}
