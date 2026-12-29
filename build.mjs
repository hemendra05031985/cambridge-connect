import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function read(rel) {
  return fs.readFileSync(path.join(__dirname, rel), 'utf8');
}

function safeInlineJs(code) {
  return code.replace(/<\/script/gi, '<\\/script');
}

const template = read('src/template.html');
const css = read('src/app.css');

const modules = [
  read('src/transliteration.js'),
  read('src/xlsx-csv.js'),
  read('src/storage.js'),
  read('src/app.js'),
].join('\n\n');

const out = template
  .replace('/*__APP_CSS__*/', () => css)
  .replace('/*__APP_MODULES__*/', () => safeInlineJs(modules));

const outPath = path.join(__dirname, 'CambridgeConnect.html');
fs.writeFileSync(outPath, out, 'utf8');
const stats = fs.statSync(outPath);
console.log(`Built ${outPath} (${(stats.size / 1024).toFixed(1)} KB)`);
