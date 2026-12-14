import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';

// Build directly from this checkout. No package registry login or local server.
const result = await build({
  entryPoints: ['app.jsx'],
  alias: { '@aiexr/dispatch-state': resolve('../../src/index.ts') },
  bundle: true,
  minify: true,
  write: false,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const css = await readFile('style.css', 'utf8');
const licenses = await Promise.all(
  ['../..', 'node_modules/react', 'node_modules/react-dom', 'node_modules/scheduler']
    .map(dir => readFile(dir + '/LICENSE', 'utf8')),
);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Did the pickup save? · dispatch-state</title>
<style>${css}</style></head>
<body><div id="root"></div>
<noscript>This example needs JavaScript. It runs entirely on this device.</noscript>
<script>${result.outputFiles[0].text}</script>
<!-- ${licenses.join('\n')} -->
</body></html>\n`);
console.log('Open examples/reconnect/dist/index.html in your browser.');

const reload = await build({
  entryPoints: ['reload.mjs'],
  alias: { '@aiexr/dispatch-state': resolve('../../src/index.ts') },
  bundle: true,
  minify: true,
  write: false,
});
const page = await readFile('reload.html', 'utf8');
await writeFile('dist/reload.html', page
  .replace('/* common */', () => css)
  .replace('/* script */', () => reload.outputFiles[0].text)
  + '\n<!-- ' + licenses[0] + ' -->\n');
console.log('Open examples/reconnect/dist/reload.html to retry across page reloads.');
