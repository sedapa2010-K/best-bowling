// Makes the Android app's launch screens match Android 12+'s own round icon screen, so launch shows one steady icon:
//  - res/drawable-*/splash.png: icons/launch.svg (the launcher icon cut to its circle) at 192dp, centred, with the app
//    name (icons/launch-name.png from make-launch-name.mjs) 22dp below it — the same layout as index.html's #launch
//  - res/values(-v31)/styles.xml + manifest: launch theme whose system splash background is #1f3449
// Usage: node tools/twa-splash.mjs <android project dir>   (needs puppeteer-core, see make-launch-name.mjs; run after make-twa.mjs)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PUPPETEER_FROM || import.meta.url);
const puppeteer = require('puppeteer-core');
const proj = process.argv[2];
if (!proj) throw new Error('usage: node tools/twa-splash.mjs <android project dir>');
const res = join(proj, 'app', 'src', 'main', 'res');
const icons = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
const svg = readFileSync(join(icons, 'launch.svg'));
const name = readFileSync(join(icons, 'launch-name.png'));

// Canvas in dp: the icon in the exact centre (where the system splash and the page put it), the name below,
// and the same empty height above so the bitmap stays symmetric when Android and Chrome centre it.
const ICON = 192, GAP = 22;
const nw = name.readUInt32BE(16) / 4, nh = name.readUInt32BE(20) / 4; // PNG IHDR size; the name is drawn at 4x
const W = Math.ceil(Math.max(ICON, nw) + 8), H = 2 * (ICON / 2 + GAP + nh);
const page = `<!DOCTYPE html><html><head><style>html,body{margin:0;background:transparent;width:${W}px;height:${H}px;position:relative}
img{position:absolute;display:block}</style></head><body>
<img src="data:image/svg+xml;base64,${svg.toString('base64')}" style="width:${ICON}px;height:${ICON}px;left:${(W - ICON) / 2}px;top:${(H - ICON) / 2}px">
<img src="data:image/png;base64,${name.toString('base64')}" style="width:${nw}px;height:${nh}px;left:${(W - nw) / 2}px;top:${H / 2 + ICON / 2 + GAP}px">
</body></html>`;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
for (const [dir, scale] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  await p.setViewport({ width: W, height: H, deviceScaleFactor: scale });
  await p.setContent(page, { waitUntil: 'load' });
  await p.screenshot({ path: join(res, `drawable-${dir}`, 'splash.png'), omitBackground: true, clip: { x: 0, y: 0, width: W, height: H } });
}
await b.close();

// The launcher activity's own window is painted navy with the round icon in the middle (opaque, no open animation),
// so every hand-off — system splash -> launcher -> Chrome's copy of the splash -> page — happens over the same picture
// instead of a bare navy frame while the next screen loads its image.
mkdirSync(join(res, 'drawable'), { recursive: true });
writeFileSync(join(res, 'drawable', 'launch_window_bg.xml'), `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/backgroundColor"/>
    <item><bitmap android:src="@drawable/splash" android:gravity="center"/></item>
</layer-list>
`);
const base = `
        <item name="android:windowBackground">@drawable/launch_window_bg</item>
        <item name="android:windowAnimationStyle">@null</item>
        <item name="android:statusBarColor">#1F3449</item>
        <item name="android:navigationBarColor">#1F3449</item>`;
const style = (extra) => `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="LaunchTheme" parent="@android:style/Theme.Material.NoActionBar">${base}${extra}
    </style>
</resources>
`;
writeFileSync(join(res, 'values', 'launch_theme.xml'), style(''));
mkdirSync(join(res, 'values-v31'), { recursive: true });
writeFileSync(join(res, 'values-v31', 'launch_theme.xml'), style(`
        <item name="android:windowSplashScreenBackground">#1F3449</item>`));

const manifest = join(proj, 'app', 'src', 'main', 'AndroidManifest.xml');
const m = readFileSync(manifest, 'utf8');
writeFileSync(manifest, m.replace('android:theme="@android:style/Theme.Translucent.NoTitleBar"', 'android:theme="@style/LaunchTheme"'));
console.log('splash updated in', res);
