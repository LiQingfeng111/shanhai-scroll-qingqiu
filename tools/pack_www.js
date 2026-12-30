#!/usr/bin/env node
/* 打包网页静态资源到 www/，供 Capacitor 注入 Android 应用 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'www');
const FILES = ['index.html', 'css/style.css', 'js/data.js', 'js/map.js', 'js/meta.js', 'js/engine.js', 'js/ui.js', 'js/main.js'];
const DIRS = ['art/cards', 'art/enemies', 'art/backgrounds', 'art/hero_frames', 'art/icons/light', 'art/icons/dark', 'art/icons/cinnabar'];
const EXTRA = ['art/route_test2/generated.png', 'art/icons/CREDITS.md', 'art/app_icon/favicon.png', 'art/app_icon/icon.png'];

function copyFile(rel) {
  const src = path.join(ROOT, rel);
  if (!fs.existsSync(src)) throw new Error('missing asset: ' + rel);
  const dst = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}
fs.rmSync(OUT, { recursive: true, force: true });
FILES.forEach(copyFile);
EXTRA.forEach(copyFile);
for (const dir of DIRS) {
  const abs = path.join(ROOT, dir);
  for (const name of fs.readdirSync(abs)) {
    if (name.endsWith('.png') || name.endsWith('.svg')) copyFile(path.join(dir, name));
  }
}
console.log('packed www/:', fs.readdirSync(OUT).join(', '));
