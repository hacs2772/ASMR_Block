/**
 * 앱 화면 사진을 찍을 때 같이 쓰는 것 (make-store-shots.js · make-web-phone-shots.js)
 * 새 계정을 만들어 무료 블록으로 조합을 쌓고(완성본까지), 앱 웹 미리보기에 로그인해 둔 화면을 돌려줌.
 *
 * 준비: 서버(API)와 앱 웹 미리보기(APP)를 켜 둠. 샘플 블록만 있는 깨끗한 서버가 좋아요 (공개용 샘플과 같은 내용)
 *   cd asmr-block/mobile
 *   EXPO_PUBLIC_API_URL=http://localhost:8080/api/v1 npx expo export -p web --output-dir /tmp/app-web && npx serve -s /tmp/app-web -l 8081
 *   API=http://localhost:8080/api/v1 APP=http://localhost:8081 node scripts/<스크립트>.js
 *   (앱의 본문 글씨는 휴대폰 글꼴. BODY_FONT=PretendardVariable.woff2 를 주면 그 글꼴로 찍음, 없으면 컴퓨터의 한글 글꼴)
 */
const fs = require('fs');

const API = (process.env.API || 'http://localhost:8080/api/v1').replace(/\/$/, '');
const APP = (process.env.APP || 'http://localhost:8081').replace(/\/$/, '');
const BODY = process.env.BODY_FONT;
/** 앱 칸 둘레에 두는 여백 (흐린 유리가 끝까지 제대로 그려지게) */
const EDGE = 80;

const inline = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, url, token, body, lang) {
  const res = await fetch(API + url, {
    method,
    headers: { 'Content-Type': 'application/json', 'Accept-Language': lang || 'ko', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url} → ${res.status} ${JSON.stringify(json)}`);
  return json.data;
}

/** 새 계정 + 무료 블록 담기. codes = {이름: 소분류 코드} → pick = {이름: 블록} (없으면 같은 묶음에서) */
async function newUser(lang, codes) {
  const tag = `${lang}-${Date.now().toString(36)}`;
  const user = { email: `shots-${tag}@asmrblock.com`, password: `Shots-${tag}-pw`, nickname: lang === 'ko' ? '밤의팅글' : 'NightTingles', language: lang };
  await call('POST', '/auth/signup', null, user, lang);
  const { accessToken: token } = await call('POST', '/auth/login', null, { email: user.email, password: user.password }, lang);
  const blocks = (await call('GET', '/blocks?size=100&free=true&sort=popular', token, null, lang)).content;
  const find = (code) => blocks.find((b) => b.category?.code === code) || blocks.find((b) => b.category?.groupCode === code.split('.')[0]);
  const pick = Object.fromEntries(Object.entries(codes).map(([name, code]) => [name, find(code)]));
  const missing = Object.keys(pick).filter((k) => !pick[k]);
  if (missing.length) throw new Error(`무료 블록이 없어요: ${missing.join(', ')}`);
  for (const b of new Set(Object.values(pick))) await call('POST', `/me/blocks/${b.id}`, token, null, lang);
  return { user, token, pick, find };
}

const item = (block, repeat = 1) => ({ blockId: block.id, repeat });
const onTop = (block, startSeconds, repeat = 1) => ({ ...item(block, repeat), startSeconds });

/** 조합을 만들고 완성본이 다 될 때까지 기다림. 가입 축하 알림은 읽음으로 */
async function stack(token, lang, combos) {
  const made = [];
  for (const { title, listenMinutes, main, mix } of combos) {
    made.push(await call('POST', '/playlists', token, {
      title, isPublic: false, listenMinutes,
      main: { volume: 1, items: main },
      mix: mix ? { volume: 0.4, items: mix } : null,
    }, lang));
  }
  for (const c of made) {
    await call('POST', `/playlists/${c.id}/render`, token, null, lang);
    for (let i = 0; i < 90; i++) {
      const r = await call('GET', `/playlists/${c.id}/render`, token, null, lang);
      if (r.status === 'DONE') break;
      if (r.status === 'FAILED') throw new Error(`완성본 실패: ${c.title}`);
      await sleep(2000);
    }
  }
  await call('POST', '/me/notifications/read', token, null, lang);
  return made;
}

/**
 * 휴대폰 크기 화면으로 로그인하고, 홈에 그 조합이 크게 보일 때까지 기다림.
 * 돌려주는 것 = 앱이 든 칸(frame): goto·getByTestId 등은 그대로, 사진은 snap(app)으로.
 * (앱을 더 큰 창 안의 칸에 넣는 까닭: 그래픽 카드 없는 브라우저는 창 끝에 붙은 흐린 유리(아래 탭)를 덜 흐리게 그려서 뒤 글자가 겹쳐 보임)
 */
async function openApp(browser, lang, user, comboId, viewport) {
  const ctx = await browser.newContext({ viewport: { width: viewport.width + 2 * EDGE, height: viewport.height + 2 * EDGE }, deviceScaleFactor: 3, locale: lang === 'ko' ? 'ko-KR' : 'en-US' });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('asmr.guide.welcome.v1', 'done'); localStorage.setItem('asmr.guide.editor.v1', 'done'); } catch { /* 없어도 됨 */ }
  });
  // 웹 미리보기의 기본 글꼴 줄(-apple-system, 'Segoe UI', …)에서 'Segoe UI' 자리에 본문 글꼴을 넣음
  if (BODY) await ctx.addInitScript((src) => { new FontFace('Segoe UI', `url(${src})`, { weight: '45 920' }).load().then((f) => document.fonts.add(f)); }, inline(BODY, 'font/woff2'));
  // 사진에서는 샘플 표시("ASMR Block 샘플", "· 샘플 소리")를 뺌: 서버 내용은 그대로이고 이 브라우저가 받은 글에서만
  await ctx.route((url) => url.href.startsWith(API), async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const res = await route.fetch();
    if (!(res.headers()['content-type'] || '').includes('json')) return route.fulfill({ response: res });
    const body = (await res.text()).replaceAll('ASMR Block 샘플', 'ASMR Block').replaceAll(' · 샘플 소리', '').replaceAll(' · sample sound', '');
    return route.fulfill({ response: res, body });
  });
  await ctx.route(`${APP}/__frame`, (route) => route.fulfill({ contentType: 'text/html', body:
    `<body style="margin:${EDGE}px;background:#0F0C0A"><iframe name="app" src="/" style="display:block;border:0;width:${viewport.width}px;height:${viewport.height}px"></iframe></body>` }));
  const outer = await ctx.newPage();
  await outer.goto(`${APP}/__frame`);
  const page = outer.frame({ name: 'app' });
  await page.getByTestId('home-login').click();
  await page.getByPlaceholder('email@example.com').fill(user.email);
  await page.locator('input[type="password"]').fill(user.password);
  await page.getByTestId('submit').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.getByTestId(`hero-${comboId}`).waitFor({ timeout: 20000 });
  await sleep(1500);
  return page;
}

/** 앱이 든 칸만 찍기 */
const snap = (app) => app.page().locator('iframe').screenshot({ type: 'png' });

/** 틀어 놓은 모습: 첫 블록 위에 다른 소리가 겹치는 곳(2분쯤)부터 재생 → 들리는 블록에만 불이 켜짐 */
async function playPart(page) {
  await page.getByTestId('player-play').click();
  await sleep(700);
  const art = await page.getByTestId('timeline-art').boundingBox();
  await page.page().mouse.click(art.x + 114, art.y + art.height - 90);
  await sleep(2500);
}

/** 상태 표시줄의 배터리 */
const BATTERY = '<svg viewBox="0 0 25 12" fill="none"><rect x=".5" y=".5" width="21" height="11" rx="3.2" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="15" height="8" rx="1.9" fill="currentColor"/><path d="M23.2 4v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="currentColor" opacity=".5"/></svg>';

module.exports = { APP, BODY, BATTERY, inline, sleep, call, newUser, item, onTop, stack, openApp, snap, playPart };
