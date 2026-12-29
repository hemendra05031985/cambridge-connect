import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function read(rel) {
  return fs.readFileSync(path.join(__dirname, rel), 'utf8');
}

function readDataUri(rel, mime) {
  const b64 = fs.readFileSync(path.join(__dirname, rel)).toString('base64');
  return `data:${mime};base64,${b64}`;
}

function safeInlineJs(code) {
  return code.replace(/<\/script/gi, '<\\/script');
}

const template = read('src/template.html');
const css = read('src/app.css');

const icon192 = readDataUri('assets/icons/icon-192.png', 'image/png');
const icon180 = readDataUri('assets/icons/icon-180.png', 'image/png');
const icon32 = readDataUri('assets/icons/icon-32.png', 'image/png');
const iconIco = readDataUri('assets/icons/CambridgeConnect.ico', 'image/x-icon');

const manifestObj = {
  name: 'Cambridge Connect',
  short_name: 'Cambridge Connect',
  description: 'Multilingual WhatsApp Broadcast Desk (English, Hindi, Punjabi) — 1,000+ contacts at 10-second intervals',
  start_url: '.',
  display: 'standalone',
  background_color: '#f4f2ec',
  theme_color: '#0b6e4f',
  icons: [
    { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any maskable' }
  ]
};
const manifestUri = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(JSON.stringify(manifestObj));

const modules = [
  read('src/transliteration.js'),
  read('src/xlsx-csv.js'),
  read('src/storage.js'),
  read('src/app.js'),
].join('\n\n');

const out = template
  .replaceAll('/*__ICON_192_URI__*/', () => icon192)
  .replaceAll('/*__ICON_180_URI__*/', () => icon180)
  .replaceAll('/*__ICON_32_URI__*/', () => icon32)
  .replaceAll('/*__ICON_ICO_URI__*/', () => iconIco)
  .replaceAll('/*__MANIFEST_URI__*/', () => manifestUri)
  .replace('/*__APP_CSS__*/', () => css)
  .replace('/*__APP_MODULES__*/', () => safeInlineJs(modules));

const outPath = path.join(__dirname, 'CambridgeConnect.html');
fs.writeFileSync(outPath, out, 'utf8');
const stats = fs.statSync(outPath);
console.log(`Built ${outPath} (${(stats.size / 1024).toFixed(1)} KB)`);
