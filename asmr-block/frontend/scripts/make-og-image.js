/**
 * 링크 공유 그림(public/og-image.jpg, 1200×630) 만들기: 카톡·페이스북·검색 결과에 사이트 주소를 붙이면 나오는 카드 그림.
 * 첫 화면의 밤 협탁 사진(src/assets/hero/night.webp) 위에 로고와 첫 화면 제목만 얹음 (설명은 카드 아래 글로 나옴)
 * 사용: node scripts/make-og-image.js   (Playwright 필요. 제목·사진을 바꿨을 때만 다시 만들기)
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const inline = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
const fontDir = path.join(root, 'node_modules/@fontsource/gowun-dodum');
const fontCss = fs.readFileSync(path.join(fontDir, 'index.css'), 'utf8')
  .replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, name) => `url(${inline(path.join(fontDir, 'files', name), 'font/woff2')})`)
  .replace(/,\s*url\(\.\/files\/[^)]+\.woff\) format\('woff'\)/g, '');

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fontCss}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:#0F0C0A;color:#F5F0E7;font-family:'Gowun Dodum',sans-serif;position:relative}
.photo{position:absolute;left:0;top:-30px;width:1200px}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,12,10,.55),rgba(15,12,10,0) 62%)}
.name{position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:18px;font-size:34px}
.name svg{width:58px;height:40px}
h1{position:absolute;left:70px;top:150px;font-size:78px;font-weight:400;line-height:1.24;letter-spacing:-1px;word-break:keep-all}
</style></head><body><img class="photo" src="${inline(path.join(root, 'src/assets/hero/night.webp'), 'image/webp')}"><div class="shade"></div>
<div class="name"><svg viewBox="0 0 32 22" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 4.6V2.4A1.4 1.4 0 0 1 6.4 1h3.2A1.4 1.4 0 0 1 11 2.4v2.2M13 4.6V2.4A1.4 1.4 0 0 1 14.4 1h3.2A1.4 1.4 0 0 1 19 2.4v2.2M21 4.6V2.4A1.4 1.4 0 0 1 22.4 1h3.2A1.4 1.4 0 0 1 27 2.4v2.2"/><rect x="1" y="4.8" width="30" height="16.2" rx="2"/><rect x="4.4" y="8.2" width="23.2" height="9.4" fill="#FFE9C4" stroke="none"/></svg>ASMR Block</div>
<h1>불은 끄고,<br>소리를 켜요</h1></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const out = path.join(root, 'public', 'og-image.jpg');
  await page.screenshot({ path: out, type: 'jpeg', quality: 90 });
  await browser.close();
  console.log('만들었어요:', out, `${Math.round(fs.statSync(out).size / 1024)}KB`);
})();
