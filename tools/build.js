/**
 * VERNIER — Zero-Dependency Single-File HTML Bundler
 * Inlines src/styles.css and all ES modules (engine, levels, audio, renderer, app)
 * into a single self-contained dist/vernier.html with zero external requests.
 */
import fs from 'node:fs';
import path from 'node:path';

import { CHAPTERS, LEVELS } from '../src/levels.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

fs.mkdirSync(DIST, { recursive: true });

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/\bexport\s+(?=(const|let|var|function|class)\b)/g, '');
}

function compactCode(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('//'))
    .join('\n');
}

function compactCss(cssText) {
  return cssText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s*\n\s*/g, '')
    .replace(/\s*([{}:;,])\s*/g, '$1')
    .trim();
}

const css = compactCss(fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const moduleOrder = ['engine.js', 'audio.js', 'renderer.js', 'app.js'];
const levelsCompact = `const CHAPTERS=${JSON.stringify(CHAPTERS)};\nconst LEVELS=${JSON.stringify(LEVELS)};`;
const combinedJs = [
  levelsCompact,
  ...moduleOrder.map((file) => {
    const raw = fs.readFileSync(path.join(SRC, file), 'utf8');
    return compactCode(stripModuleSyntax(raw));
  }),
].join('\n');

const inlineScript = `<script>
(function(){'use strict';
${combinedJs}
function boot(){var r=document.getElementById('vernier-root');if(r&&!window.__vernier){window.__vernier=new VernierApp(r);}}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',boot);}else{boot();}
})();
</script>`;

const bundledHtml = html
  .replace('<link rel="stylesheet" href="./src/styles.css" />', `<style>${css}</style>`)
  .replace(/<script type="module">[\s\S]*?<\/script>/, inlineScript);

const outFile = path.join(DIST, 'vernier.html');
fs.writeFileSync(outFile, bundledHtml, 'utf8');

// Sanity-check the bundled JS parses cleanly using Node's Function constructor
const scriptMatch = bundledHtml.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) throw new Error('Bundled script tag missing!');
new Function(scriptMatch[1]);

console.log(`Built ${outFile} (${(Buffer.byteLength(bundledHtml) / 1024).toFixed(1)} KB, ${bundledHtml.split('\n').length} lines) — syntax verified!`);
