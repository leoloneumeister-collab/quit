import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const page = await readFile('src/page.html', 'utf8');
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"></head><body>\n${page}<script>${js}</script></body></html>\n`);
console.log('dist/index.html', (js.length / 1024).toFixed(0), 'KB of script');
