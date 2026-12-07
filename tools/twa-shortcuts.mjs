// Adds launcher shortcuts to the Android app (long-press the app icon): today's scores, settle up, stats.
// Each opens https://sedapa2010-k.github.io/best-bowling/?tab=<tab>; app.js reads ?tab= at boot.
//  - app/build.gradle: the `shortcuts` list (English labels); its generateShorcutsFile task writes res/xml/shortcuts.xml
//  - res/values-ko/shortcut_strings.xml: Korean labels for Korean phones
//  - res/drawable*/sc_*.xml: icons drawn from the app's own tab icons (gold on navy; adaptive on Android 8+)
// Usage: node tools/twa-shortcuts.mjs <android project dir>   (run after make-twa.mjs; safe to rerun)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const proj = process.argv[2];
if (!proj) throw new Error('usage: node tools/twa-shortcuts.mjs <android project dir>');
const res = join(proj, 'app', 'src', 'main', 'res');
const BASE = 'https://sedapa2010-k.github.io/best-bowling/';

// Glyph paths are the 24-unit stroke icons from app.js (P.pin / P.receipt / P.chart), stroke 1.8 unless given.
const SHORTCUTS = [
  { tab: 'record', icon: 'sc_record', en: ['Scores', 'Record scores'], ko: ['오늘 기록', '오늘 점수 기록'],
    paths: [['M12 2.2c1.6 0 2.3 1.3 2.3 2.7 0 1.4-.9 2.2-.9 3.1 0 .9 2.5 2.9 2.5 6.5 0 3-1.1 5.5-1.7 7.3H9.8c-.6-1.8-1.7-4.3-1.7-7.3 0-3.6 2.5-5.6 2.5-6.5 0-.9-.9-1.7-.9-3.1 0-1.4.7-2.7 2.3-2.7z'], ['M10.5 6.1h3']] },
  { tab: 'cost', icon: 'sc_cost', en: ['Settle', 'Settle costs'], ko: ['정산', '비용 정산'],
    paths: [['M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z'], ['M9 8h6M9 12h6M9 16h3']] },
  { tab: 'stats', icon: 'sc_stats', en: ['Stats', 'View stats'], ko: ['통계', '통계 보기'],
    paths: [['M3 20h18'], ['M6 16v-5M11 16V6M16 16v-8M21 16v-3', 2.4]] },
];
const NAVY = '#FF1F3449', GOLD = '#FFE2C27E';

const glyph = (paths) => paths.map(([d, w = 1.8]) =>
  `        <path android:pathData="${d}" android:fillColor="#00000000" android:strokeColor="${GOLD}" android:strokeWidth="${w}" android:strokeLineCap="round" android:strokeLineJoin="round"/>`).join('\n');
const vector = (size, body) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${size}dp" android:height="${size}dp" android:viewportWidth="${size}" android:viewportHeight="${size}">
${body}
</vector>
`;

for (const d of ['drawable', 'drawable-anydpi-v26', 'values-ko']) mkdirSync(join(res, d), { recursive: true });
for (const s of SHORTCUTS) {
  // Android 8+: adaptive icon, navy background and the glyph (48dp) in the middle of the 108dp foreground
  writeFileSync(join(res, 'drawable', `${s.icon}_fg.xml`), vector(108, `    <group android:translateX="30" android:translateY="30" android:scaleX="2" android:scaleY="2">\n${glyph(s.paths)}\n    </group>`));
  writeFileSync(join(res, 'drawable-anydpi-v26', `${s.icon}.xml`), `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/backgroundColor"/>
    <foreground android:drawable="@drawable/${s.icon}_fg"/>
</adaptive-icon>
`);
  // Android 7: navy circle with the glyph
  writeFileSync(join(res, 'drawable', `${s.icon}.xml`), vector(48, `    <path android:pathData="M24 0a24 24 0 1 1 0 48a24 24 0 1 1 0-48z" android:fillColor="${NAVY}"/>
    <group android:translateX="10.4" android:translateY="10.4" android:scaleX="1.133" android:scaleY="1.133">\n${glyph(s.paths)}\n    </group>`));
}

writeFileSync(join(res, 'values-ko', 'shortcut_strings.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
${SHORTCUTS.map((s, i) => `    <string name="shortcut_short_name_${i}">${s.ko[0]}</string>\n    <string name="shortcut_name_${i}">${s.ko[1]}</string>`).join('\n')}
</resources>
`);

const gradle = join(proj, 'app', 'build.gradle');
const list = SHORTCUTS.map((s) => `        [name: '${s.en[1]}', short_name: '${s.en[0]}', url: '${BASE}?tab=${s.tab}', icon: '${s.icon}'],`).join('\n');
const g = readFileSync(gradle, 'utf8');
const g2 = g.replace(/    shortcuts: \[\],|    shortcuts: \[\n[\s\S]*?\n    \],/, `    shortcuts: [\n${list}\n    ],`);
if (g2 === g && !g.includes(list)) throw new Error('shortcuts list not found in build.gradle');
writeFileSync(gradle, g2);
console.log('shortcuts added in', proj);
