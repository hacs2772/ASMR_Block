/**
 * 스토어용 사진 만들기 (Playwright): 앱 웹 미리보기를 휴대폰 크기로 찍고 → 위에 한 줄 설명을 붙여 스토어 크기로.
 *
 *   구글 플레이   store/play/{ko,en}/0N-*.jpg      1080×2160 (긴 쪽이 짧은 쪽의 2배 이하)
 *   앱스토어      store/appstore/{ko,en}/0N-*.jpg  1320×2868 (6.9인치 아이폰)
 *   플레이 그래픽 store/play/{ko,en}/feature-graphic.png 1024×500 (첫 화면의 밤 협탁 사진)
 *   (아이콘 store/play/icon-512.png는 design/render/icon_pack.py가 만듦)
 *
 * 준비·글꼴: app-shots.js 맨 위. 그다음
 *   API=http://localhost:8080/api/v1 APP=http://localhost:8081 node scripts/make-store-shots.js   (OUT=다른 폴더)
 * 새 계정을 만들어 무료 블록으로 조합 두 개를 쌓고, 완성본이 다 만들어지면 찍어요 (계정은 언어마다 하나씩)
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { APP, BODY, BATTERY, inline, sleep, call, newUser, item, onTop, stack, openApp, snap, playPart } = require('./app-shots');

const OUT = path.resolve(process.env.OUT || path.join(__dirname, '..', '..', 'store'));
const HERO = path.join(__dirname, '..', '..', 'frontend', 'src', 'assets', 'hero');
const FONT = path.join(__dirname, '..', 'node_modules', '@expo-google-fonts', 'gowun-dodum', '400Regular', 'GowunDodum_400Regular.ttf');

/** 앱 색(src/theme.ts)과 같은 밤·우윳빛 */
const COLORS = { night: '#0F0C0A', paper: '#F5F0E7', muted: '#B9AFA2', lamp: '#FFE9C4' };

/** 화면마다: 휴대폰 뒤로 번지는 빛 색(그 화면의 블록 빛), 위에 붙는 제목(두 줄)과 작은 글 */
const SCREENS = [
  { name: 'home', light: '#4D8BFF', ko: ['불은 끄고,<br>소리를 켜요', '내 조합을 누르면 바로 들려요'], en: ['Lights off,<br>sounds on', 'Your combos, one tap away'] },
  { name: 'tonight', light: '#FFAB4D', ko: ['한 줄이면<br>오늘 밤 조합', '느낌을 적으면 어울리는 블록을 끼워 드려요'], en: ['Tonight’s mix<br>in one line', 'Describe the mood, we pick the blocks'] },
  { name: 'editor', light: '#2CC4C4', ko: ['딸깍 끼워 만드는<br>나만의 ASMR', '둘째 줄에는 빗소리를 살짝 겹쳐요'], en: ['Click together<br>your own ASMR', 'Layer soft rain on the second row'] },
  { name: 'player', light: '#FF7D9C', ko: ['잠들 때까지<br>끊김 없이', '화면을 꺼도 계속, 타이머로 스르르'], en: ['No gaps until<br>you fall asleep', 'Plays with the screen off, fades with a timer'] },
  { name: 'shop', light: '#4FD98A', ko: ['좋아하는 소리만<br>블록으로', '탭핑, 바스락, 귓속말, 빗소리'], en: ['Only the sounds<br>you love', 'Tapping, crinkles, whispers, rain'] },
  { name: 'combos', light: '#B07CFF', ko: ['남이 쌓은 조합도<br>한 번에 담기', '들어 보고 마음에 들면 내 조합으로'], en: ['Keep a whole combo<br>in one tap', 'Listen first, save what you like'] },
];

/** 찍는 앱 화면의 높이 (가로 390, 상태 표시줄 빼고. 요즘 아이폰과 같은 비율) */
const SCREEN = 790;

const COMBOS = {
  ko: ['잠들기 전 탭핑 + 빗소리', '비 오는 숲속의 밤'],
  en: ['Tapping in the rain', 'Rainy forest night'],
};
const TONIGHT_LINE = { ko: '비 오는 날 카페에서 책 읽는 느낌', en: 'Reading in a café on a rainy day' };
const FEATURE = {
  ko: ['불은 끄고,<br>소리를 켜요', '좋아하는 소리 블록을 끼워 만드는 나만의 ASMR'],
  en: ['Lights off,<br>sounds on', 'Your own ASMR, built from sound blocks'],
};

/** 언어마다 새 계정 + 조합 두 개 (완성본까지) */
async function prepare(lang) {
  const { user, token, pick, find } = await newUser(lang, {
    tap: 'tap.keyboard', tap2: 'tap.tapping', crinkle: 'crinkle.plastic', whisper: 'whisper.whisper', rain: 'rain.rain', waves: 'rain.sea', nature: 'nature.wind',
  });
  const [, main] = await stack(token, lang, [
    { title: COMBOS[lang][1], listenMinutes: 240, main: [item(pick.nature), item(pick.rain), item(pick.waves)] },
    { title: COMBOS[lang][0], listenMinutes: 480, main: [item(pick.tap), item(pick.crinkle), item(pick.whisper), item(pick.tap2)], mix: [onTop(pick.rain, 60), onTop(pick.waves, 420)] },
  ]);
  // 상점 "요즘 뜨는" 첫 줄에 여러 소리가 섞이게 한 번씩 틀어 둠
  for (const code of ['slime.wax', 'tap.click', 'noise.bowl', 'scratch.brush', 'cut.cut']) await call('POST', `/blocks/${find(code).id}/play`, token, null, lang);
  return { user, main };
}

/** 앱 화면 찍기 (3배, 위에 상태 표시줄 44를 붙여 휴대폰 한 화면으로) */
async function capture(browser, lang, { user, main }) {
  const page = await openApp(browser, lang, user, main.id, { width: 390, height: SCREEN });
  const shots = {};
  const keep = async (name) => { shots[name] = await snap(page); };

  await keep('home');
  await page.getByTestId('tonight').scrollIntoViewIfNeeded();
  await page.getByTestId('tonight-input').fill(TONIGHT_LINE[lang]);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  // 조합 이름 줄이 머리글 바로 아래에 오게 (머리글 뒤로 블록 사진이 반쯤 걸리지 않게)
  const head = await page.getByTestId('tab-header').boundingBox();
  const name = await page.getByText(COMBOS[lang][0], { exact: true }).first().boundingBox();
  await page.getByTestId('tonight').evaluate((el, by) => {
    let box = el.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (box) box.scrollTop += by;
  }, name.y - (head.y + head.height) - 17);
  await sleep(600);
  await keep('tonight');

  for (const [route, name, wait] of [['/explore', 'shop', 2500], [`/editor/${main.id}`, 'editor', 3500], [`/player/${main.id}`, 'player', 3000], ['/combos', 'combos', 2500]]) {
    await page.goto(APP + route);
    await sleep(wait);
    if (name === 'player') await playPart(page);
    await keep(name);
  }
  await page.page().context().close();
  return shots;
}

const LOGO = `<svg viewBox="0 0 32 22" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 4.6V2.4A1.4 1.4 0 0 1 6.4 1h3.2A1.4 1.4 0 0 1 11 2.4v2.2M13 4.6V2.4A1.4 1.4 0 0 1 14.4 1h3.2A1.4 1.4 0 0 1 19 2.4v2.2M21 4.6V2.4A1.4 1.4 0 0 1 22.4 1h3.2A1.4 1.4 0 0 1 27 2.4v2.2"/><rect x="1" y="4.8" width="30" height="16.2" rx="2"/><rect x="4.4" y="8.2" width="23.2" height="9.4" fill="${COLORS.lamp}" stroke="none"/></svg>`;
const base = () => `@font-face { font-family: 'Gowun Dodum'; src: url(${inline(FONT, 'font/ttf')}); }
    ${BODY ? `@font-face { font-family: 'Pretendard'; font-weight: 45 920; src: url(${inline(BODY, 'font/woff2')}); }` : ''}
    * { margin: 0; box-sizing: border-box; }
    body { background: ${COLORS.night}; color: ${COLORS.paper}; font-family: 'Gowun Dodum', sans-serif; position: relative; overflow: hidden; word-break: keep-all; }
    h1 { font-weight: 400; letter-spacing: -0.01em; }`;

/** 밤의 벽에 블록 빛이 번지고, 그 앞에 휴대폰 화면 */
function frameHtml(png, light, [title, sub], width, height) {
  const top = Math.round(height * 0.052);
  const size = Math.round(width * 0.083);
  const phoneTop = Math.round(top + size * 2.5 + width * 0.105);
  const phoneHeight = height - phoneTop - Math.round(height * 0.035);
  const k = phoneHeight / (SCREEN + 44 + 14);   // 화면 1pt = k px (테두리 7씩)
  return `<!doctype html><html><head><meta charset="utf-8"><style>${base()}
    body { width: ${width}px; height: ${height}px; text-align: center; }
    .wall { position: absolute; left: 0; top: 0; width: 100%; height: 62%; object-fit: cover; object-position: 50% 0; filter: brightness(1.7) saturate(.6);
      -webkit-mask-image: linear-gradient(#000 40%, transparent 78%); opacity: .75; }
    .light { position: absolute; left: -25%; right: -25%; top: ${Math.round(height * 0.12)}px; height: ${Math.round(height * 0.62)}px;
      background: radial-gradient(50% 50% at 50% 46%, ${light}D8, ${light}7A 42%, ${light}2B 66%, transparent 88%); }
    h1 { position: absolute; left: 0; right: 0; top: ${top}px; font-size: ${size}px; line-height: 1.25; }
    p { position: absolute; left: 0; right: 0; top: ${Math.round(top + size * 2.5 + width * 0.016)}px; font-size: ${Math.round(width * 0.036)}px; color: ${COLORS.muted}; }
    .phone { position: absolute; left: 50%; top: ${phoneTop}px; width: ${404 * k}px; height: ${phoneHeight}px; margin-left: ${-202 * k}px; padding: ${7 * k}px; border-radius: ${50 * k}px;
      background: #060505; box-shadow: 0 0 0 ${1 * k}px #3b3530, inset 0 0 0 ${0.8 * k}px rgba(255,255,255,.10), 0 ${26 * k}px ${60 * k}px rgba(0,0,0,.65); }
    .glass { width: 100%; height: 100%; border-radius: ${43 * k}px; overflow: hidden; background: ${COLORS.night}; }
    .bar { height: ${44 * k}px; padding: ${6 * k}px ${27 * k}px 0; display: flex; justify-content: space-between; align-items: center; font: 600 ${15 * k}px 'Pretendard', 'Noto Sans KR', sans-serif; }
    .bar svg { width: ${25 * k}px; height: ${12 * k}px; }
    .glass img { display: block; width: 100%; }
  </style></head><body><img class="wall" src="${inline(path.join(HERO, 'night_m.webp'), 'image/webp')}"><div class="light"></div>
    <h1>${title}</h1><p>${sub}</p>
    <div class="phone"><div class="glass"><div class="bar"><span>11:40</span>${BATTERY}</div>
      <img src="data:image/png;base64,${png.toString('base64')}"></div></div></body></html>`;
}

/** 플레이 스토어 맨 위 큰 그림: 첫 화면의 밤 협탁 */
function featureHtml(lang) {
  const [title, sub] = FEATURE[lang];
  return `<!doctype html><html><head><meta charset="utf-8"><style>${base()}
    body { width: 1024px; height: 500px; }
    img { position: absolute; left: 0; top: -52px; width: 1024px; }
    .shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(15,12,10,.6), rgba(15,12,10,0) 62%); }
    .name { position: absolute; left: 58px; top: 48px; display: flex; align-items: center; gap: 14px; font-size: 27px; }
    .name svg { width: 46px; height: 32px; }
    h1 { position: absolute; left: 56px; top: 108px; font-size: 62px; line-height: 1.22; }
    p { position: absolute; left: 58px; top: 274px; width: 330px; font-size: 21px; line-height: 1.5; color: ${COLORS.muted}; text-wrap: balance; }
  </style></head><body><img src="${inline(path.join(HERO, 'night.webp'), 'image/webp')}"><div class="shade"></div>
    <div class="name">${LOGO}ASMR Block</div><h1>${title}</h1><p>${sub}</p></body></html>`;
}

async function render(browser, html, width, height, file, type) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, type, ...(type === 'jpeg' ? { quality: 88 } : {}) });
  await page.close();
  console.log('  ', path.relative(process.cwd(), file));
}

(async () => {
  const browser = await chromium.launch();
  // 한국어·영어를 같이 (완성본을 기다리는 시간이 대부분)
  await Promise.all(['ko', 'en'].map(async (lang) => {
    console.log(`[${lang}] 계정·조합 준비 (완성본까지 기다려요)`);
    const shots = await capture(browser, lang, await prepare(lang));
    for (const [i, screen] of SCREENS.entries()) {
      const n = `${String(i + 1).padStart(2, '0')}-${screen.name}.jpg`;
      const html = (w, h) => frameHtml(shots[screen.name], screen.light, screen[lang], w, h);
      await render(browser, html(1080, 2160), 1080, 2160, path.join(OUT, 'play', lang, n), 'jpeg');
      await render(browser, html(1320, 2868), 1320, 2868, path.join(OUT, 'appstore', lang, n), 'jpeg');
    }
    await render(browser, featureHtml(lang), 1024, 500, path.join(OUT, 'play', lang, 'feature-graphic.png'), 'png');
  }));
  await browser.close();
  console.log('끝:', OUT);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
