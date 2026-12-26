// node shots.mjs <outdir> <levels> [time] : same moment at each LEVEL, plus render time
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = 'shots', levels = '0,1,2,3,4,5,6,7,8,9', time = '42'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text().slice(0, 600)); });
p.on('pageerror', e => console.log('pageerror:', e.message));
for (const l of levels.split(',')) {
  // same random sparks every run, so only the LEVEL differs between pictures
  await p.addInitScript(() => { let s = 1; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
  const t0 = Date.now();
  await p.goto(`file://${process.cwd()}/dist/index.html?shot=${time}&level=${l}${process.env.EXTRA || ''}`);
  await p.waitForFunction(() => window.__ready, null, { timeout: 180000 });
  await p.screenshot({ path: `${out}/L${l}.png` });
  console.log('level', l, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
await b.close();
