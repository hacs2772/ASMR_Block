/**
 * 웹 첫 화면 "앱" 칸의 휴대폰에 들어가는 진짜 앱 화면 (Playwright): app_{a,b,c}_{ko,en}.png (1170×2532)
 *   a 듣기(재생 중) · b 홈 · c 만들기
 * 준비·글꼴: app-shots.js 맨 위. 그다음
 *   API=… APP=… node scripts/make-web-phone-shots.js <design 작업 폴더(WORK)>   → design/render/make.sh phone_ui 가 협탁 위 휴대폰에 끼움
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { APP, BODY, BATTERY, inline, sleep, newUser, item, onTop, stack, openApp, playPart } = require('./app-shots');

const OUT = path.resolve(process.argv[2] || '.');
const COMBOS = {
  ko: ['겨울 바다 앞 모닥불', '비 오는 날 사무실'],
  en: ['Campfire by the winter sea', 'Rainy day at the office'],
};
const CLOCK = { a: '11:42', b: '11:40', c: '11:38' };

async function shoot(browser, lang) {
  const { user, token, pick } = await newUser(lang, {
    rain: 'rain.rain', key: 'tap.keyboard', sea: 'rain.sea', wind: 'nature.wind', wax: 'slime.wax', whisper: 'whisper.whisper', clock: 'tap.click', bowl: 'noise.bowl',
  });
  const [, main] = await stack(token, lang, [
    { title: COMBOS[lang][1], listenMinutes: 480, main: [item(pick.key), item(pick.clock), item(pick.whisper)], mix: [onTop(pick.rain, 60, 2)] },
    { title: COMBOS[lang][0], listenMinutes: 480, main: [item(pick.sea), item(pick.bowl), item(pick.wax), item(pick.whisper)], mix: [onTop(pick.wind, 60), onTop(pick.rain, 480)] },
  ]);
  // 아이폰처럼 위 상태 표시줄 47 · 아래 빈 줄 34를 뺀 크기 (아래쪽은 나무 받침에 가려짐)
  const page = await openApp(browser, lang, user, main.id, { width: 390, height: 763 });
  const shots = { b: await page.screenshot() };
  await page.goto(`${APP}/editor/${main.id}`);
  await sleep(3500);
  shots.c = await page.screenshot();
  await page.goto(`${APP}/player/${main.id}`);
  await sleep(3000);
  await playPart(page);
  shots.a = await page.screenshot();
  await page.context().close();

  const frame = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  for (const name of ['a', 'b', 'c']) {
    await frame.setContent(`<style>${BODY ? `@font-face { font-family: P; src: url(${inline(BODY, 'font/woff2')}); font-weight: 45 920; }` : ''}
      * { margin: 0; } body { background: #0F0C0A; color: #F5F0E7; }
      .bar { height: 47px; box-sizing: border-box; padding: 8px 32px 0; display: flex; justify-content: space-between; align-items: center; font: 600 15.5px P, 'Noto Sans KR', sans-serif; }
      .bar svg { width: 26px; height: 12.5px; } img { display: block; width: 390px; }</style>
      <div class="bar"><span>${CLOCK[name]}</span>${BATTERY}</div><img src="data:image/png;base64,${shots[name].toString('base64')}">`);
    await frame.evaluate(() => document.fonts.ready);
    const file = path.join(OUT, `app_${name}_${lang}.png`);
    await frame.screenshot({ path: file });
    console.log('  ', file);
  }
  await frame.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  await Promise.all(['ko', 'en'].map((lang) => shoot(browser, lang)));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
