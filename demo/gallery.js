// Scroll-driven 3D: a spinning media ring, two sliding strips, and sections that swing into view.
import config from './config.js';

const $ = (s) => document.querySelector(s);
const clamp = (v) => Math.min(1, Math.max(0, v));
const isVideo = (src) => /\.(mp4|webm|mov)$/i.test(src);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Only play videos that are on screen
const watch = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
  if (isIntersecting) target.play().catch(() => {});
  else target.pause();
}));

function tile(i) {
  const src = config.photos[i % config.photos.length] || '';
  const box = document.createElement('div');
  box.className = 'shot';
  if (!src) {
    box.style.setProperty('--hue', 300 + ((i * 37) % 90));
    box.textContent = i % 3 === 2 ? '▶ video soon' : 'photo soon';
  } else if (isVideo(src)) {
    const v = Object.assign(document.createElement('video'), { src, muted: true, loop: true, playsInline: true, preload: 'metadata' });
    box.append(v);
    watch.observe(v);
  } else {
    box.append(Object.assign(document.createElement('img'), { src, alt: config.name, loading: 'lazy' }));
  }
  return box;
}

const count = Math.max(8, config.photos.length);
const ring = $('#ring');
ring.append(...Array.from({ length: count }, (_, i) => tile(i)));
const strips = [...document.querySelectorAll('.strip')];
strips.forEach((s, row) => s.append(...Array.from({ length: 8 }, (_, i) => tile(i + row * 3))));

if (!still) {
  document.body.classList.add('moves');
  const swing = [...document.querySelectorAll('main section h2, #cards, #arena, #bundles, .swing')];
  // offsetTop ignores transforms, so animating an element does not feed back into its own position
  const top = (n) => { let y = 0; for (; n; n = n.offsetParent) y += n.offsetTop; return y; };
  const zone = $('#spin');
  let last = -1;

  const frame = () => {
    requestAnimationFrame(frame);
    const y = scrollY, h = innerHeight;
    const key = y + innerWidth * 1e6 + h * 1e3 + document.body.scrollHeight;
    if (key === last) return;
    last = key;

    for (const n of swing) {
      const p = 1 - Math.pow(1 - clamp((y + h - top(n)) / (h * 0.45)), 3);
      n.style.transform = p >= 1 ? '' : `perspective(900px) translateY(${(1 - p) * 90}px) rotateX(${(1 - p) * 40}deg) scale(${0.9 + p * 0.1})`;
      n.style.opacity = 0.15 + p * 0.85;
    }

    // ring: one full turn while the section stays pinned
    const turn = clamp((y - top(zone)) / (zone.offsetHeight - h));
    const size = ring.offsetWidth;
    const radius = size / 2 / Math.tan(Math.PI / count) + 24;
    const tip = Math.sin(turn * Math.PI) * -9;
    ring.style.transform = `translateZ(${-radius}px) rotateX(${tip}deg) rotateY(${-turn * 360}deg)`;
    [...ring.children].forEach((c, i) => {
      const angle = (i / count) * 360;
      const facing = Math.cos(((angle - turn * 360) * Math.PI) / 180);
      c.style.transform = `rotateY(${angle}deg) translateZ(${radius}px)`;
      c.style.opacity = 0.25 + 0.75 * clamp((facing + 0.3) / 1.3);
    });

    strips.forEach((s, row) => {
      const p = clamp((y + h - top(s.parentNode)) / (h + s.parentNode.offsetHeight));
      const travel = s.scrollWidth - s.parentNode.offsetWidth;
      s.style.transform = `translateX(${-travel * (row ? 1 - p : p)}px)`;
      [...s.children].forEach((c, i) => {
        c.style.transform = `rotateY(${(p - 0.5) * (row ? -50 : 50)}deg) rotateZ(${Math.sin(i + p * 6) * 4}deg) translateY(${Math.sin(i * 1.3 + p * 9) * 14}px)`;
      });
    });
  };
  frame();
}
