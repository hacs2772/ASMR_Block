// @ts-check
const fs = require('fs');
const { test, expect, API, APP, TONE } = require('./helpers');
const findLayoutProblems = require('./layout-finder');

const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

/**
 * 화면 배치: 작은 휴대폰·태블릿·PC 크기에서 한국어·영어로 열어 글자가 붙거나 겹치거나 잘리는 곳이 없는지.
 * (영어는 30~50% 길고, 태블릿은 PC 배치가 좁아지는 곳이라 눈으로 볼 때 놓치기 쉬움)
 * + 화면마다 한 번씩 접근성(axe-core): 글자와 바탕의 대비, 이름 없는 버튼·사진, 잘못 붙인 이름표.
 * + 여는 동안 보던 내용이 밀리지 않는지: 뒤늦게 온 칸이 위로 끼어들면 누르려던 버튼이 도망감.
 */
const USER = { email: 'test@asmrblock.com', password: 'password123' };
const PHONE = [360, 740];
const SMALL = [320, 640]; // 가장 작은 휴대폰 (글자를 크게 해 둔 휴대폰도 이만큼 좁아짐)
const WEB_SIZES = [SMALL, PHONE, [834, 1112], [1280, 860]];
const APP_SIZES = [SMALL, PHONE, [430, 932]];

/** 화면 크기를 마음대로 바꾸는 창. user가 있으면 로그인한 채로 */
async function openContext(browser, request, { baseURL, lang, user }) {
  const context = await browser.newContext({ baseURL, isMobile: false, hasTouch: false, reducedMotion: 'reduce', locale: lang === 'en' ? 'en-US' : 'ko-KR', bypassCSP: true });
  const login = user ? (await (await request.post(`${API}/auth/login`, { data: user })).json()).data : null;
  await context.addInitScript(([language, session]) => {
    localStorage.setItem('asmr.lang', language);
    localStorage.setItem('asmr.guide.welcome.v1', 'done');
    localStorage.setItem('asmr.guide.editor.v1', 'done');
    window['shifts'] = [];
    new PerformanceObserver((list) => list.getEntries().forEach((/** @type {any} */ e) => {
      const node = e.sources?.[0]?.node;
      const el = node?.nodeType === 3 ? node.parentElement : node;
      if (!e.hadRecentInput) window['shifts'].push([e.value, el ? `${el.tagName.toLowerCase()} "${(el.innerText || '').replace(/\s+/g, ' ').slice(0, 30)}"` : '?']);
    })).observe({ type: 'layout-shift', buffered: true });
    if (!session || localStorage.getItem('accessToken')) return;
    for (const [key, value] of [['accessToken', session.accessToken], ['refreshToken', session.refreshToken]]) {
      localStorage.setItem(key, value); // 웹
      localStorage.setItem(`asmr.${key}`, value); // 앱 미리보기
    }
    localStorage.setItem('auth-storage', JSON.stringify({ state: { user: session.user, isAuthenticated: true }, version: 0 }));
  }, [lang, login]);
  return context;
}

/**
 * 접근성 문제를 글로 (WCAG A·AA). 이름과 보이는 글자를 낱말까지 견주는 시험 단계 규칙은 빼고,
 * 키보드로 옆으로 넘기기는 웹만 (앱은 휴대폰에서 손가락으로 넘김)
 */
async function findAccessibilityProblems(page) {
  await page.evaluate(AXE);
  const inApp = page.url().startsWith(APP);
  return page.evaluate(async (app) => {
    const run = await window['axe'].run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'], rules: { 'label-content-name-mismatch': { enabled: false }, 'scrollable-region-focusable': { enabled: !app } },
    });
    return run.violations.flatMap((v) => v.nodes.map((n) => `${v.id} (${v.help}) ${n.html.replace(/\s+/g, ' ').slice(0, 140)}`));
  }, inApp);
}

/** 여는 동안 얼마나 밀렸는지 (브라우저가 재는 CLS). 0.1이 넘으면 사람 눈에도 띔 */
async function findShift(page) {
  const shifts = await page.evaluate(() => window['shifts']);
  const sum = shifts.reduce((a, [value]) => a + value, 0);
  return sum > 0.1 ? [`여는 동안 화면이 밀림 ${sum.toFixed(2)} (${shifts.sort((a, b) => b[0] - a[0])[0][1]})`] : [];
}

/** 여러 화면을 탭 네 개로 나눠 열고, 크기마다 살펴봄. 화면 = 주소, 또는 [주소, 연 다음에 할 일] */
async function sweep(context, screens, sizes) {
  const problems = [];
  const queue = [...screens];
  await Promise.all([1, 2, 3, 4].map(async () => {
    const page = await context.newPage();
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [path, open] = [next].flat();
      // 밀리는 것은 넓은 화면에서 잘 보여서 가장 넓게 열고, 그다음 휴대폰 크기부터 하나씩
      const [width, height] = sizes[sizes.length - 1];
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined); // 소리를 받는 중이면 조용해지지 않을 수 있음
      for (const problem of await findShift(page)) problems.push(`${path}: ${problem}`);
      await page.setViewportSize({ width: PHONE[0], height: PHONE[1] });
      if (open) await open(page);
      for (const [w, h] of sizes) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(300);
        for (const problem of await page.evaluate(findLayoutProblems)) problems.push(`${path} ${w}px: ${problem}`);
      }
      for (const problem of new Set(await findAccessibilityProblems(page))) problems.push(`${path}: ${problem}`);
    }
    await page.close();
  }));
  return problems;
}

// 화면을 많이 열어서 다른 검사보다 오래 걸림
test.describe.configure({ timeout: 150_000 });

const first = (page, prefix) => page.locator(`[data-testid^="${prefix}"]`).filter({ visible: true }).first();

for (const lang of ['ko', 'en']) {
  test(`웹 (${lang}): 처음 온 사람이 보는 화면`, async ({ browser, request, baseURL }) => {
    const context = await openContext(browser, request, { baseURL, lang });
    expect(await sweep(context, [
      '/', '/shop', '/combos', '/listen/1', '/requests', '/tingle-test', '/sell/guide', '/login', '/signup',
      ['/create', async (page) => { await first(page, 'tile-').click(); await page.waitForTimeout(400); await first(page, 'brick-main-').click(); }],
      ['/guide', (page) => page.getByTestId('guide-replay').click()],
      ['/shop', (page) => page.getByTestId('shop-narrow').click()],
    ], WEB_SIZES)).toEqual([]);
    await context.close();
  });

  test(`웹 (${lang}): 로그인한 사람이 보는 화면`, async ({ browser, request, baseURL }) => {
    const context = await openContext(browser, request, { baseURL, lang, user: USER });
    expect(await sweep(context, [
      ['/', (page) => expect(page.getByTestId('home-mine')).toBeVisible()],
      '/me/combos', '/profile', '/creator/1',
      ['/sell', async (page) => { await page.getByTestId('sell-file').setInputFiles(TONE); await expect(page.getByTestId('trimmer')).toBeVisible(); }],
      ['/combos', (page) => page.getByTestId('notif-bell').click()],
    ], WEB_SIZES)).toEqual([]);
    await context.close();
  });

  test(`앱 (${lang}): 큰 메뉴와 내 정보·플레이어`, async ({ browser, request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
    const guest = await openContext(browser, request, { baseURL: APP, lang });
    const member = await openContext(browser, request, { baseURL: APP, lang, user: USER });
    const [forGuest, forMember] = await Promise.all([
      sweep(guest, ['/', '/explore', '/help', '/tingle-test', '/recording-guide', '/profile', '/login'], APP_SIZES),
      sweep(member, [
        ['/', (page) => expect(first(page, 'hero-')).toBeVisible()],
        '/combos', '/library', '/upload', '/profile', '/requests', '/editor/new', '/coins', '/notifications', '/creator/1', '/settings/creator', '/settings/nickname',
        ['/player/1', (page) => page.getByTestId('player-timer').click()],
      ], APP_SIZES),
    ]);
    expect([...forGuest, ...forMember]).toEqual([]);
    await guest.close();
    await member.close();
  });
}
