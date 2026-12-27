// Идемпотентный патч Android-проекта: манифест, стили, версия. Подпись НЕ трогаем (apksigner в CI).
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const A = p => path.join(root, 'android', p);
const read = p => fs.readFileSync(p, 'utf8');
const write = (p, s) => fs.writeFileSync(p, s);
const log = m => console.log('✔ ' + m);

if (!fs.existsSync(A('app/build.gradle'))) {
  console.error('✕ Папка android/ не найдена. Сначала: npx cap add android');
  process.exit(1);
}

/* Манифест: вибрация + portrait */
const manPath = A('app/src/main/AndroidManifest.xml');
let man = read(manPath);
if (!man.includes('android.permission.VIBRATE')) {
  man = man.replace(/<application/,
    '<uses-permission android:name="android.permission.VIBRATE" />\n\n    <application');
  log('Манифест: VIBRATE');
}
if (!man.includes('android:screenOrientation')) {
  man = man.replace('android:name=".MainActivity"',
    'android:name=".MainActivity"\n            android:screenOrientation="portrait"');
  log('Манифест: portrait');
}
write(manPath, man);

/* Базовые стили: цвета system bars */
const stylesPath = A('app/src/main/res/values/styles.xml');
let st = read(stylesPath);
const barItems =
  '        <item name="android:statusBarColor">#0B0906</item>\n' +
  '        <item name="android:navigationBarColor">#0B0906</item>\n';
for (const name of ['AppTheme.NoActionBar', 'AppTheme.NoActionBarLaunch']) {
  const esc = name.replace(/\./g, '\\.');
  const re = new RegExp('(<style name="' + esc + '"[^>]*>)([\\s\\S]*?)(</style>)');
  st = st.replace(re, (m, open, body, close) =>
    body.includes('statusBarColor') ? m : open + body + barItems + '    ' + close);
}
write(stylesPath, st);
log('Стили: system bars');

/* API 27+: cutout */
const v27dir = A('app/src/main/res/values-v27');
fs.mkdirSync(v27dir, { recursive: true });
const v27file = path.join(v27dir, 'styles.xml');
if (!fs.existsSync(v27file)) {
  write(v27file, `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="AppTheme">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:statusBarColor">#0B0906</item>
        <item name="android:navigationBarColor">#0B0906</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
    </style>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="android:statusBarColor">#0B0906</item>
        <item name="android:navigationBarColor">#0B0906</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
    </style>
</resources>
`);
  log('Стили v27: cutout');
}

/* Версия из CI (внутри defaultConfig, безопасно) */
const bgPath = A('app/build.gradle');
let bg = read(bgPath);
bg = bg.replace(/versionCode \d+/,
  'versionCode (System.getenv("VERSION_CODE") ?: "1").toInteger()');
bg = bg.replace(/versionName "[^"]*"/,
  'versionName (System.getenv("VERSION_NAME") ?: "1.0")');
write(bgPath, bg);
log('Gradle: версия из CI');

console.log('Готово: Android-проект пропатчен (без вмешательства в подпись).');
