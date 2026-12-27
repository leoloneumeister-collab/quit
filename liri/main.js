import config from './config.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);

document.title = config.name;
document.querySelectorAll('[data-name]').forEach((n) => (n.textContent = config.name));
$('#tagline').textContent = config.tagline;
$('#about').textContent = config.about;
$('#year').textContent = new Date().getFullYear();
$('#rate').textContent = `${config.coinsPerEuro} Liri Dollars = €1, always.`;

for (const { label, url } of config.links) {
  $('#links').append(url
    ? el('a', { className: 'btn', href: url, textContent: label, target: '_blank', rel: 'noopener' })
    : el('span', { className: 'btn off', textContent: `${label} (soon)` }));
}

for (const src of config.photos) {
  const box = el('div', { className: 'shot' });
  box.append(src ? el('img', { src, alt: config.name, loading: 'lazy' }) : el('span', { textContent: 'photo soon' }));
  $('#gallery').append(box);
}

for (const [label, url] of [['Imprint', config.imprintUrl], ['Privacy', config.privacyUrl]]) {
  if (url) $('#legal').append(el('a', { href: url, textContent: label }));
}

// Age gate. A self-declaration only, fine for a non-explicit page.
const gate = $('#gate'), main = $('main');
const enter = () => { gate.hidden = true; main.inert = false; document.body.classList.remove('locked'); };
main.inert = true;
let seen = false;
try { seen = localStorage.getItem('adult') === '1'; } catch {}
if (seen) enter();
$('#yes').addEventListener('click', () => { try { localStorage.setItem('adult', '1'); } catch {} enter(); });

import('./shop.js');

// 3D is decoration: if WebGL is missing, the page still works.
import('./scene.js').then((m) => { m.start(config); document.body.classList.add('has3d'); }).catch((e) => console.warn('3D off:', e));

// Hero text fades out so the 3D has the stage
const intro = $('.intro');
addEventListener('scroll', () => {
  const o = document.body.classList.contains('has3d') ? Math.max(0, 1 - scrollY / (innerHeight * 0.3)) : 1;
  intro.style.opacity = o;
  intro.style.visibility = o ? '' : 'hidden';
  $('.hint').style.opacity = o;
}, { passive: true });
