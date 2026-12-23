// Builds the Android app's Capacitor project (a WebView app that carries the web files inside it; it replaced
// the TWA in 1.0.10 because the closed-test agency stopped accepting TWA apps).
// Usage: node tools/make-cap.mjs <versionCode>          e.g. node tools/make-cap.mjs 11
//   versionName is APP_VERSION from js/app.js. The project lives outside OneDrive (Gradle fails under the Korean
//   path): C:\Users\leejj\bbtools\cap, with @capacitor/core, android and cli 8 installed there (npm). It:
//   1. copies the web app into cap/www (CSP widened for Capacitor's bridge, which may be injected inline),
//   2. creates android/ on first run (npx cap add android) and syncs www into it,
//   3. lays tools/cap/java and tools/cap/res over the template, plus the launcher icons, splash and shortcut
//      icons from the TWA project (C:\Users\leejj\bbtools\twa, made by make-twa.mjs / twa-splash.mjs /
//      twa-shortcuts.mjs), and patches the manifest and version.
// Then build:  cd /c/Users/leejj/bbtools/cap/android && JAVA_HOME=/c/Users/leejj/bbtools/jdk-21.0.13.1+2 ./gradlew bundleRelease assembleRelease
// and sign:    powershell -ExecutionPolicy Bypass -File 'C:\Users\leejj\bbtools\cap\sign.ps1'
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAP = 'C:/Users/leejj/bbtools/cap';
const TWA_RES = 'C:/Users/leejj/bbtools/twa/app/src/main/res';
const PKG = 'io.github.sedapa2010k.bestbowling';
const SDK = 'C:/Users/leejj/bbtools/android-sdk';
// AdMob ids (public: they ship in every APK). Debug builds use Google's test unit instead (AdBanner.java).
const ADMOB_APP = 'ca-app-pub-7168641238794119~3778141946';
const ADMOB_BANNER = 'ca-app-pub-7168641238794119/8148631797';
const ADS_DEPS = ['com.google.android.gms:play-services-ads:25.6.0', 'com.google.android.ump:user-messaging-platform:4.0.0'];

const code = Number(process.argv[2]);
if (!Number.isInteger(code) || code < 1) throw new Error('usage: node tools/make-cap.mjs <versionCode>');
const appJs = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const name = (appJs.match(/const APP_VERSION = '([^']+)'/) || [])[1];
if (!name) throw new Error('APP_VERSION not found in js/app.js');
if (!fs.existsSync(path.join(CAP, 'node_modules/@capacitor/android'))) throw new Error(`run npm install in ${CAP} first`);

const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const run = (cmd) => execSync(cmd, { cwd: CAP, stdio: 'inherit' });

// 1. Capacitor config + web files
write(path.join(CAP, 'capacitor.config.json'), JSON.stringify({
  appId: PKG,
  appName: '볼링비서',
  webDir: 'www',
  backgroundColor: '#1F3449',
  android: { allowMixedContent: false, captureInput: false, webContentsDebuggingEnabled: false },
  // MainActivity pads the WebView itself, so the page never sits under the bars on any WebView version
  plugins: { SystemBars: { insetsHandling: 'disable', style: 'LIGHT' } },
}, null, 2) + '\n');

const www = path.join(CAP, 'www');
fs.rmSync(www, { recursive: true, force: true });
for (const d of ['css', 'js', 'icons']) fs.cpSync(path.join(root, d), path.join(www, d), { recursive: true });
fs.copyFileSync(path.join(root, 'manifest.webmanifest'), path.join(www, 'manifest.webmanifest'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const patched = html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'");
if (patched === html) throw new Error("index.html: script-src 'self' not found");
write(path.join(www, 'index.html'), patched);

// 2. Android project
const android = path.join(CAP, 'android');
if (!fs.existsSync(android)) run('npx cap add android');
run('npx cap sync android');
write(path.join(android, 'local.properties'), `sdk.dir=${SDK}\n`);

// 3. Native overlay
const main = path.join(android, 'app/src/main');
const res = path.join(main, 'res');
const javaDir = path.join(main, 'java', ...PKG.split('.'));
for (const f of fs.readdirSync(path.join(root, 'tools/cap/java'))) fs.copyFileSync(path.join(root, 'tools/cap/java', f), path.join(javaDir, f));
// drop Capacitor's template icons and splash, then bring in the app's own from the TWA project
for (const d of fs.readdirSync(res)) {
  if (/^(mipmap|drawable)/.test(d)) fs.rmSync(path.join(res, d), { recursive: true, force: true });
}
fs.rmSync(path.join(res, 'values/ic_launcher_background.xml'), { force: true });
for (const d of fs.readdirSync(TWA_RES)) {
  if (/^(mipmap|drawable)/.test(d)) fs.cpSync(path.join(TWA_RES, d), path.join(res, d), { recursive: true });
}
fs.cpSync(path.join(root, 'tools/cap/res'), res, { recursive: true });
// shortcut_legacy_background.xml from the TWA project uses this colour
write(path.join(res, 'values/twa_colors.xml'), '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="shortcut_background">#F5F5F5</color>\n</resources>\n');

write(path.join(res, 'values/admob.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="admob_banner_id" translatable="false">${ADMOB_BANNER}</string>\n</resources>\n`);

const mf = path.join(main, 'AndroidManifest.xml');
let m = fs.readFileSync(mf, 'utf8');
m = m.replace(/\s*android:roundIcon="[^"]*"/, '')
  .replace('android:allowBackup="true"', 'android:allowBackup="false"'); // records stay on the phone (privacy policy)
if (!m.includes('screenOrientation')) {
  m = m.replace('android:launchMode="singleTask"', 'android:launchMode="singleTask"\n            android:screenOrientation="portrait"');
}
if (!m.includes('android.app.shortcuts')) {
  m = m.replace(/(<category android:name="android.intent.category.LAUNCHER" \/>\s*<\/intent-filter>)/,
    '$1\n\n            <meta-data android:name="android.app.shortcuts" android:resource="@xml/shortcuts" />');
}
m = m.replace(/\s*<meta-data\s+android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"[^>]*\/>/, '')
  .replace(/\s*<\/application>/, `\n\n        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="${ADMOB_APP}" />\n    </application>`);
if (!m.includes(ADMOB_APP)) throw new Error('AndroidManifest.xml: AdMob id not added');
if (!m.includes('android.app.shortcuts') || !m.includes('allowBackup="false"')) throw new Error('AndroidManifest.xml patch failed');
fs.writeFileSync(mf, m);

fs.copyFileSync(path.join(root, 'tools/cap/sign.ps1'), path.join(CAP, 'sign.ps1'));

const gradle = path.join(android, 'app/build.gradle');
let g = fs.readFileSync(gradle, 'utf8');
g = g.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "${name}"`);
for (const dep of ADS_DEPS) {
  const id = dep.slice(0, dep.lastIndexOf(':'));
  g = g.split('\n').filter((l) => !l.includes(id + ':')).join('\n').replace(/\ndependencies \{/, `\ndependencies {\n    implementation "${dep}"`);
}
// The debug build installs next to the Play Store app, under its own name, and shows only test ads
if (!g.includes('applicationIdSuffix')) g = g.replace(/buildTypes \{/, "buildTypes {\n        debug {\n            applicationIdSuffix '.test'\n        }");
if (!ADS_DEPS.every((d) => g.includes(d)) || !g.includes('applicationIdSuffix')) throw new Error('build.gradle patch failed');
fs.writeFileSync(gradle, g);
for (const [dir, label] of [['values', 'Bowling TEST'], ['values-ko', '볼링비서 테스트']]) {
  write(path.join(android, 'app/src/debug/res', dir, 'strings.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">${label}</string>\n    <string name="title_activity_main">${label}</string>\n</resources>\n`);
}

console.log(`Capacitor project ready: ${android} (version ${name}, code ${code})`);
