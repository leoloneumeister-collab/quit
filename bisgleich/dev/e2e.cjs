/* Braucht laufenden dev/server.js mit leerer Test-Datenbank. BASE, ADMIN_PASSWORD, SHOTS (Ordner, optional) */
const { chromium } = require('playwright'), assert = require('node:assert');
const BASE = process.env.BASE || 'http://localhost:8123', PW = process.env.ADMIN_PASSWORD, S = process.env.SHOTS;
(async () => {
  const b = await chromium.launch(), errs = [];
  const ctx = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, geolocation: { latitude: 52.52, longitude: 13.405, accuracy: 12 }, permissions: ['geolocation', 'clipboard-read', 'clipboard-write'] });
    await c.route('https://tile.openstreetmap.org/**', r => r.abort()); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
  const axe = async (p, n) => { if (S) { await p.waitForTimeout(150); await p.screenshot({ path: `${S}/${n}.png`, fullPage: true }); } if (process.env.AXE) { await p.evaluate(require('fs').readFileSync(process.env.AXE, 'utf8')); const r = await p.evaluate(() => axe.run()); for (const v of r.violations) errs.push(`axe ${n} ${v.id} ${v.nodes.map(x => x.target)}`); }
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push('overflow ' + n); };
  const h = (p, t) => p.locator('h1', { hasText: t }).waitFor({ timeout: 25000 });
  const call = (p, path, data) => p.evaluate(async ([path, data]) => (await fetch('/api/' + path, data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {})).status, [path, data]);

  const w = await ctx(390, 844), m = await ctx(390, 844), a = await ctx(1200, 850), mail = `lea${Date.now()}@example.com`;
  await w.goto(BASE); await axe(w, '01-start'); await a.goto(BASE); await axe(a, '02-start-desktop');
  await w.goto(BASE + '/app#neu'); await w.fill('#name', 'Lea'); await w.fill('#email', mail); await w.fill('#password', 'sehrgeheim123'); await w.check('#woman'); await axe(w, '03-konto');
  await w.click('button[type=submit]'); await h(w, 'Hallo Lea');
  assert.equal(await call(w, 'trip', { minutes: 20 }), 403); assert.equal(await call(w, 'admin/users'), 401);
  await axe(w, '04-ausweis');
  const png = Buffer.from((await a.evaluate(() => { const c = document.createElement('canvas'); c.width = 1000; c.height = 630; const x = c.getContext('2d'); x.fillStyle = '#cfe3df'; x.fillRect(0, 0, 1000, 630); x.fillStyle = '#8aa'; x.fillRect(50, 140, 260, 340); x.fillStyle = '#123'; x.font = '40px sans-serif'; x.fillText('MUSTER AUSWEIS', 50, 80); x.fillText('Lea', 380, 220); x.fillText('T22000129', 700, 80); return c.toDataURL().split(',')[1]; })), 'base64');
  await w.setInputFiles('#ausweis', { name: 'a.png', mimeType: 'image/png', buffer: png }); await h(w, 'schwärzen');
  const r = await w.locator('canvas').boundingBox(); await w.mouse.move(r.x + r.width * .68, r.y + r.height * .04); await w.mouse.down(); await w.mouse.move(r.x + r.width * .96, r.y + r.height * .16, { steps: 4 }); await w.mouse.up();
  assert.deepEqual(await w.evaluate(() => [...document.querySelector('canvas').getContext('2d').getImageData(800, 60, 1, 1).data.slice(0, 3)]), [0, 0, 0]);
  await axe(w, '05-schwaerzen'); await w.check('#consent'); await w.click('text=Zur Prüfung senden'); await h(w, 'Wir schauen kurz'); await axe(w, '06-wartet');

  await a.goto(BASE + '/admin'); await a.fill('#password', 'falsch-falsch-falsch'); await a.click('button[type=submit]'); await a.locator('.err').waitFor(); await axe(a, '07-admin-login');
  await a.fill('#password', PW); await a.click('button[type=submit]'); await h(a, 'offen'); const sec = a.locator('.person', { hasText: mail });
  const src = await sec.locator('img').getAttribute('src'); assert.equal(await call(a, src.slice(5)), 200); assert.equal(await call(w, src.slice(5)), 401);
  await a.waitForFunction(() => document.querySelector('.person img').naturalWidth > 0); await axe(a, '08-admin');
  await sec.locator('text=Ablehnen').click(); await sec.locator('text=nicht gut zu erkennen').click(); await sec.waitFor({ state: 'detached' }); assert.equal(await call(a, src.slice(5)), 404);
  await w.reload(); await h(w, 'Noch einmal'); await w.setInputFiles('#ausweis', { name: 'a.png', mimeType: 'image/png', buffer: png }); await w.check('#consent'); await w.click('text=Zur Prüfung senden'); await h(w, 'Wir schauen kurz');
  await a.click('text=Neu laden'); await sec.waitFor(); await sec.getByRole('button', { name: 'Bestätigen' }).click(); await sec.waitFor({ state: 'detached' }); assert.equal(await call(a, src.slice(5)), 404); await axe(a, '09-admin-leer');

  await w.click('text=Status prüfen'); await h(w, 'Bereit'); await axe(w, '10-bereit'); await w.click('text=Loslaufen'); await h(w, 'Schick deinen Link');
  await w.evaluate(() => { delete Navigator.prototype.share; }); await w.click('text=Link schicken'); await w.locator('text=Link kopiert').waitFor();
  const link = (await w.evaluate(() => navigator.clipboard.readText())).match(/http\S+/)[0];
  await m.goto(link); await h(m, 'Lea läuft'); await axe(m, '11-link'); await m.fill('#name', 'Mira'); await m.click('text=Ich schaue mit'); await h(m, 'ist unterwegs');
  await h(w, 'nicht allein'); await axe(w, '12-unterwegs'); await axe(m, '13-begleitung');
  await w.context().setGeolocation({ latitude: 52.523, longitude: 13.41, accuracy: 8 });
  await m.waitForFunction(() => document.querySelector('a[href*="mlat=52.523"]'), null, { timeout: 30000 });
  await w.click('text=Hilfe holen'); await h(w, 'Hilferuf ist raus'); await h(m, 'braucht Hilfe'); await axe(w, '14-hilfe'); await axe(m, '15-alarm');
  await w.click('text=Alles gut'); await h(m, 'ist unterwegs');
  await w.reload(); await h(w, 'nicht allein'); await w.click('text=Ich bin da'); await h(w, 'Schön, dass'); await axe(w, '16-da'); await h(m, 'ist zu Hause'); await axe(m, '17-angekommen');
  const d = await m.evaluate(async t => (await fetch('/api/watch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: t }) })).json(), link.split('#')[1]); assert.equal(d.pos, null);
  assert.equal(await call(m, 'watch', { token: 'falsch' }), 404);
  const o = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: '{}' }); assert.equal(o.status, 403);
  await w.click('text=Fertig'); await h(w, 'Bereit'); await w.click('text=Ausloggen'); await h(w, 'Willkommen'); await w.fill('#email', mail); await w.fill('#password', 'falsch12345'); await w.click('button[type=submit]'); await w.locator('.err').waitFor();
  await w.fill('#password', 'sehrgeheim123'); await w.click('button[type=submit]'); await h(w, 'Bereit');
  await a.click('text=Neu laden'); await a.locator('.row', { hasText: mail }).locator('button').click(); await a.locator('.row', { hasText: mail }).waitFor({ state: 'detached' }); assert.equal(await call(w, 'trip', { minutes: 20 }), 403);
  await w.reload(); await h(w, 'Noch einmal'); await w.click('text=Konto löschen'); await h(w, 'Schön, dass du da'); assert.equal(await call(w, 'login', { email: mail, password: 'sehrgeheim123' }), 401);
  await w.goto(BASE + '/datenschutz'); await axe(w, '18-datenschutz');
  await b.close(); if (errs.length) { console.log(errs.join('\n')); process.exit(1); } console.log('Alles grün');
})().catch(e => { console.error(e); process.exit(1); });
