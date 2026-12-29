{
const $ = s => document.querySelector(s);
const root = document.documentElement;

/* Straße: Häuser und Laternen */
const houses = [[0,170,205,'#1b2f98'],[170,130,160,'#16277f'],[300,190,225,'#1b2f98'],[760,150,190,'#16277f'],[910,200,235,'#1b2f98'],[1110,140,175,'#16277f'],[1250,190,215,'#1b2f98']];
$('#houses').innerHTML = houses.map(([x, w, h, c], n) => {
  const y = 372 - h; let win = '';
  for (let r = 0; r < Math.floor((h - 60) / 48); r++) for (let k = 0; k < Math.floor((w - 20) / 42); k++) {
    const lit = (n * 5 + r * 3 + k * 7) % 4 === 0;
    win += `<path d="M${x + 22 + k * 42} ${y + 22 + r * 48}h22v28h-22z" fill="${lit ? '#ffe7a3' : '#0d1a5c'}"/>`;
  }
  const roof = n % 2 ? `<path d="M${x - 6} ${y}h${w + 12}l-24 -34H${x + 18}z" fill="#0d1a5c"/>` : `<path d="M${x - 5} ${y - 8}h${w + 10}v10H${x - 5}z" fill="#0d1a5c"/>`;
  return `<path d="M${x} ${y}h${w}v${h}H${x}z" fill="${c}"/>${roof}${win}<path d="M${x + w / 2 - 13} 330h26v42h-26z" fill="#0d1a5c"/>`;
}).join('');
$('#lamps').innerHTML = [90, 690, 1200].map(x => `<path d="M${x - 40} 190h28l72 192H${x - 112}z" fill="url(#cone)"/><path d="M${x} 382V196q0-20-20-20h-10" fill="none" stroke="#081040" stroke-width="6"/><path d="M${x - 44} 178h36l6 12h-48z" fill="#081040"/><path d="M${x - 42} 190h32v5h-32z" fill="#fff6d6"/>`).join('');

/* Zahlen: SKiD 2024 */
$('#bars').innerHTML = [['Eigene Wohngegend', '66,1', '82,7'], ['Bus und Bahn', '33,2', '57,2'], ['Straßen und Plätze', '26,9', '54,1'], ['Parks', '11,1', '34,8']]
  .map(([n, f, m]) => `<div><h3>${n}</h3>${[['f', 'Frauen', f], ['m', 'Männer', m]].map(([c, l, v]) => `<div class="row ${c}"><span>${l} <b>${v} %</b></span><i style="--w:${v.replace(',', '.')}%"></i></div>`).join('')}</div>`).join('');

/* Ansicht */
$('#big').onclick = e => e.currentTarget.setAttribute('aria-pressed', root.classList.toggle('big'));
$('#easy').onclick = e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on);
  document.querySelectorAll('[data-easy]').forEach(p => { p.dataset.full ??= p.textContent; p.textContent = on ? p.dataset.easy : p.dataset.full; });
};

/* Prototyp */
const pals = [['Mira', 'ist gerade wach'], ['Jonas', 'öffnet den Link im Browser'], ['Mama', 'per Anruf']];
let pal = 'Mira';
const next = () => pals.map(p => p[0]).find(n => n !== pal);
const btn = (to, label, cls = '') => `<button type="button" data-to="${to}" class="${cls}">${label}</button>`;
const route = p => {
  const pts = [[24, 122], [92, 122], [92, 74], [186, 74], [186, 32], [262, 32]];
  const all = 'M' + pts.map(q => q.join(' ')).join('L'), at = pts[p];
  return `<svg class="path" viewBox="0 0 290 150" role="img" aria-label="Schematischer Weg, etwa ${p === 2 ? 'ein Drittel' : 'zwei Drittel'} geschafft"><path d="${all}" fill="none" stroke="#7f96f5" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path d="M${pts.slice(0, p + 1).map(q => q.join(' ')).join('L')}" fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path d="M246 34l18-17 18 17v18h-36z" fill="#ffe7a3"/><circle cx="${at[0]}" cy="${at[1]}" r="13" fill="#ff7759" stroke="#fff" stroke-width="4"/></svg>`;
};
const views = {
  start: () => ['', `<h2 tabindex="-1">Wohin gehst du?</h2>
    <div class="goal"><b>Nach Hause</b>14 Minuten zu Fuß</div>
    <fieldset><legend>Wer schaut mit?</legend>${pals.map(([n, s]) => `<label class="pal"><input type="radio" name="pal" value="${n}" ${n === pal ? 'checked' : ''}><span>${n}<small>${s}</small></span></label>`).join('')}</fieldset>
    <div class="end">${btn('ask', 'Loslaufen', 'go')}<p class="fine">Prototyp mit Beispieldaten. Es wird nichts gesendet.</p></div>`],
  ask: () => ['', `<h2 tabindex="-1">${pal} wird gefragt</h2><p>Dein Weg gilt erst als begleitet, wenn ${pal} zusagt.</p>${route(1)}
    <div class="end">${btn('walk', `${pal} sagt zu`, 'go')}${btn('start', 'Jemand anderen fragen')}</div>`],
  walk: () => ['', `<h2 tabindex="-1">${pal} schaut mit</h2><p>Noch 9 Minuten. Akku 62 %.</p>${route(2)}
    <div class="end">${btn('home', 'Ich bin da', 'go')}<div class="two">${btn('ring', 'Ruf mich an')}${btn('check', 'Ich bleibe stehen')}</div>${btn('alarm', 'Hilfe holen', 'help')}</div>`],
  check: () => ['', `<h2 tabindex="-1">Alles okay?</h2><p>Du stehst seit 2 Minuten. Wenn du nicht antwortest, wird ${pal} in einer Minute angerufen.</p>${route(3)}
    <div class="end">${btn('walk', 'Ja, alles gut', 'go')}${btn('alarm', 'Hilfe holen', 'help')}</div>`],
  ring: () => ['call', `<p>Anruf</p><h2 tabindex="-1">${pal}</h2><p>Ein vorgetäuschter Anruf. Er gibt dir einen Grund, dich abzuwenden und zu reden.</p>
    <div class="end">${btn('talk', 'Annehmen', 'go')}${btn('walk', 'Ablehnen')}</div>`],
  talk: () => ['call', `<p>Verbunden mit</p><h2 tabindex="-1">${pal}</h2><p>„Hey, wo bist du gerade? Ich komm dir entgegen, ich bin schon an der Ecke.“</p><p>Lass Pausen zum Antworten. Die Stimme redet weiter.</p>
    <div class="end">${btn('walk', 'Auflegen')}</div>`],
  alarm: () => ['alarm', `<h2 tabindex="-1">${pal} weiß, dass du Hilfe brauchst</h2><ul class="chain"><li><b>${pal}</b>hat den Alarm gesehen</li><li><b>${next()}</b>wird als Nächstes angerufen</li></ul><p>Beide sehen deinen Standort und Akkustand.</p>
    <div class="end">${btn('sos', '112 anrufen', 'help')}${btn('walk', 'Fehlalarm, alles gut')}</div>`],
  sos: () => ['alarm', `<h2 tabindex="-1">Hier würde jetzt 112 gewählt</h2><p>Im Prototyp passiert nichts. Bist du wirklich in Gefahr, nutze die Telefon-App oder den Link ganz oben auf der Seite.</p><div class="goal"><b>Das sagst du am Telefon</b>Wo du bist. Was passiert ist. Dann auf Fragen warten.</div>
    <div class="end">${btn('walk', 'Zurück zum Weg', 'go')}</div>`],
  home: () => ['home', `<h2 tabindex="-1">Du bist da.</h2><p>${pal} weiß Bescheid und kann jetzt auch schlafen.</p><svg viewBox="0 0 260 200" aria-hidden="true"><path d="M30 96 130 16l100 80v98H30z" fill="#2340c9"/><path d="M130 16l100 80v98h-60z" fill="#1c35b4"/><path d="M18 100 130 10l112 90" fill="none" stroke="#0d1a5c" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/><path d="M106 194v-68h48v68z" fill="#ff7759"/><circle cx="145" cy="162" r="4" fill="#fff"/><path d="M52 112h34v34H52zM174 112h34v34h-34z" fill="#fff6d6"/></svg><p><b>Deine Strecke ist gelöscht.</b></p>
    <div class="end">${btn('start', 'Von vorn', 'go')}</div>`]
};
function show(name, focus = true) {
  const [cls, html] = views[name](), s = $('#screen');
  s.className = 'screen ' + cls; s.innerHTML = html;
  if (focus) s.querySelector('h2').focus({ preventScroll: true });
  const top = $('#prototyp').getBoundingClientRect().top;
  if (focus && top < 0) $('#prototyp').scrollIntoView();
  if (focus && name === 'alarm') navigator.vibrate?.([200, 100, 200, 100, 400]);
  if (focus && name === 'home') navigator.vibrate?.(80);
}
$('#screen').addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b) show(b.dataset.to); });
$('#screen').addEventListener('change', e => { if (e.target.name === 'pal') pal = e.target.value; });
show('start', false);
}
