// Renders the app name shown under the icon on the launch screen ("Bowling Secretary", Playfair Display like the
// in-app brand) to icons/launch-name.png at 4x, and inlines it into index.html's #launch overlay as a data URI
// (an <img> with a file src loads a frame late and blinks). tools/twa-splash.mjs puts the same picture into the
// Android splash, so every launch stage shows the same icon + name.
// Usage: node tools/make-launch-name.mjs   (needs puppeteer-core: set PUPPETEER_FROM to a path inside a folder where
// it is installed, e.g. C:/Users/leejj/bbtools/shots/x; CHROME overrides the Chrome path)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PUPPETEER_FROM || import.meta.url);
const puppeteer = require('puppeteer-core');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const html = `<!DOCTYPE html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;1,600&display=block" rel="stylesheet">
<style>html,body{margin:0;background:transparent}
#n{display:inline-block;padding:2px 6px 6px;font:600 26px/1.15 'Playfair Display',serif;letter-spacing:.3px;color:#f5f2ec;white-space:nowrap}
#n em{color:#e2c27e;font-style:italic}</style></head>
<body><span id="n">Bowling <em>Secretary</em></span></body></html>`;

const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
await p.setViewport({ width: 600, height: 200, deviceScaleFactor: 4 });
await p.setContent(html, { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);
if (!(await p.evaluate(() => document.fonts.check("600 26px 'Playfair Display'")))) throw new Error('Playfair Display did not load');
const el = await p.$('#n');
const box = await el.boundingBox();
const w = Math.ceil(box.width), h = Math.ceil(box.height);
await p.setViewport({ width: w, height: h, deviceScaleFactor: 4 });
const png = await el.screenshot({ omitBackground: true, clip: { x: box.x, y: box.y, width: w, height: h } });
await b.close();
writeFileSync(join(root, 'icons', 'launch-name.png'), png);

const file = join(root, 'index.html');
const img = `<img class="launch-name" alt="" width="${w}" height="${h}" src="data:image/png;base64,${Buffer.from(png).toString('base64')}">`;
let s = readFileSync(file, 'utf8');
s = /<img class="launch-name"[^>]*>/.test(s)
  ? s.replace(/<img class="launch-name"[^>]*>/, img)
  : s.replace(/(<div id="launch"[\s\S]*?<\/svg>)(<\/div>)/, `$1${img}$2`);
writeFileSync(file, s);
console.log(`launch-name.png ${w}x${h} css px (4x) written and inlined into index.html`);
