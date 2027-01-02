// Puts the page, its script and three.js into one file, so that it opens with a
// double-click and the simulator can serve it without a web server of its own.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('.', import.meta.url);
const out = await build({
  entryPoints: [new URL('src/main.js', here).pathname],
  bundle: true, minify: true, write: false, format: 'iife',
  target: 'es2020', legalComments: 'inline', charset: 'utf8',
});
// "</script" inside a string would end the inline script early.
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const page = readFileSync(new URL('src/page.html', here), 'utf8');
writeFileSync(new URL('treadmill-view.html', here), page.replace('/*SCRIPT*/', () => js));
console.log(`treadmill-view.html, ${Math.round(js.length / 1024)} KB of script`);
