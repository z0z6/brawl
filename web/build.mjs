// Składa całą grę w jeden plik HTML, który ładuje aplikacja na Androida (działa bez internetu).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

// node build.mjs komiks: ta sama gra w stylu komiksowym, do pliku web/komiks/index.html
const comic = process.argv[2] === 'komiks';
const out = new URL(comic ? 'komiks/' : '../app/src/main/assets/', import.meta.url);
const r = await build({
  entryPoints: [comic ? 'src/main-komiks.js' : 'src/main.js'], define: { __COMIC__: String(comic) }, bundle: true, minify: true, write: false, outdir: 'x', format: 'iife',
  target: ['chrome87'], loader: { '.woff2': 'dataurl' }, legalComments: 'eof', charset: 'utf8',
});
const get = ext => r.outputFiles.find(f => f.path.endsWith(ext)).text;
const js = get('.js').replace(/<\/script/gi, '<\\/script');
let html = readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => get('.css')).replace('/*JS*/', () => js);
if (comic) html = html.replace('<title>Arena Brawl</title>', '<title>Arena Brawl: styl komiksowy</title>')
  .replace(/(<meta name="claude:search" content=")[^"]*/, '$1Grywalny podgląd Arena Brawl w stylu komiksowym: papierowa gra zręcznościowa przerysowana na gruby tusz, płaskie kolory i napisy BUM. Przycisk Styl przełącza sześć odmian: klasyk, noir, manga, stary druk, neon i czysta kreska. Wybierasz jednego ze zwierzaków i walczysz na miejskim placu z botami w trzech trybach. Comic book style top-down brawler, cel shading, halftone, battle royale.')
  .replace('content="#e8175d"', 'content="#ffd21f"');
mkdirSync(out, { recursive: true });
writeFileSync(new URL('index.html', out), html);
console.log(`${comic ? 'web/komiks' : 'app/src/main/assets'}/index.html: ${(html.length / 1024).toFixed(0)} KB`);
