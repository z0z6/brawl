// Składa całą grę w jeden plik HTML, który ładuje aplikacja na Androida (działa bez internetu).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const out = new URL('../app/src/main/assets/', import.meta.url);
const r = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, outdir: 'x', format: 'iife',
  target: ['chrome87'], loader: { '.woff2': 'dataurl' }, legalComments: 'eof', charset: 'utf8',
});
const get = ext => r.outputFiles.find(f => f.path.endsWith(ext)).text;
const js = get('.js').replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => get('.css')).replace('/*JS*/', () => js);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('index.html', out), html);
console.log(`app/src/main/assets/index.html: ${(html.length / 1024).toFixed(0)} KB`);
