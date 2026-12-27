import config from './config.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);

document.title = `Concept demo for ${config.name}`;
$('#who').textContent = config.name === 'Your Name' ? 'Not a real creator page.' : `Not ${config.name}'s website, and not approved by ${config.name}.`;
document.querySelectorAll('[data-name]').forEach((n) => (n.textContent = config.name));
$('#tagline').textContent = config.tagline;
$('#about').textContent = config.about;
$('#year').textContent = new Date().getFullYear();
$('#rate').textContent = `${config.coinsPerEuro} Coins = €1, always.`;

for (const { label, url } of config.links) {
  $('#links').append(url
    ? el('a', { className: 'btn', href: url, textContent: label, target: '_blank', rel: 'noopener' })
    : el('span', { className: 'btn off', textContent: `${label} (soon)` }));
}

for (const [label, url] of [['Imprint', config.imprintUrl], ['Privacy', config.privacyUrl]]) {
  if (url) $('#legal').append(el('a', { href: url, textContent: label }));
}

import('./shop.js');
import('./gallery.js');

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
