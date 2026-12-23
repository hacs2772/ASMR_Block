// @ts-check
const { test, expect, API, APP, TONE } = require('./helpers');
const findLayoutProblems = require('./layout-finder');

/**
 * 화면 배치: 작은 휴대폰·태블릿·PC 크기에서 한국어·영어로 열어 글자가 붙거나 겹치거나 잘리는 곳이 없는지.
 * (영어는 30~50% 길고, 태블릿은 PC 배치가 좁아지는 곳이라 눈으로 볼 때 놓치기 쉬움)
 */
const USER = { email: 'test@asmrblock.com', password: 'password123' };
const PHONE = [360, 740];
const WEB_SIZES = [PHONE, [834, 1112], [1280, 860]];
const APP_SIZES = [PHONE, [430, 932]];

/** 화면 크기를 마음대로 바꾸는 창. user가 있으면 로그인한 채로 */
async function openContext(browser, request, { baseURL, lang, user }) {
  const context = await browser.newContext({ baseURL, isMobile: false, hasTouch: false, reducedMotion: 'reduce', locale: lang === 'en' ? 'en-US' : 'ko-KR' });
  const login = user ? (await (await request.post(`${API}/auth/login`, { data: user })).json()).data : null;
  await context.addInitScript(([language, session]) => {
    localStorage.setItem('asmr.lang', language);
    localStorage.setItem('asmr.guide.welcome.v1', 'done');
    localStorage.setItem('asmr.guide.editor.v1', 'done');
    if (!session || localStorage.getItem('accessToken')) return;
    for (const [key, value] of [['accessToken', session.accessToken], ['refreshToken', session.refreshToken]]) {
      localStorage.setItem(key, value); // 웹
      localStorage.setItem(`asmr.${key}`, value); // 앱 미리보기
    }
    localStorage.setItem('auth-storage', JSON.stringify({ state: { user: session.user, isAuthenticated: true }, version: 0 }));
  }, [lang, login]);
  return context;
}

/** 여러 화면을 탭 네 개로 나눠 열고, 크기마다 살펴봄. 화면 = 주소, 또는 [주소, 연 다음에 할 일] */
async function sweep(context, screens, sizes) {
  const problems = [];
  const queue = [...screens];
  await Promise.all([1, 2, 3, 4].map(async () => {
    const page = await context.newPage();
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [path, open] = [next].flat();
      await page.setViewportSize({ width: PHONE[0], height: PHONE[1] });
      await page.goto(path);
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined); // 소리를 받는 중이면 조용해지지 않을 수 있음
      if (open) await open(page);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(300);
        for (const problem of await page.evaluate(findLayoutProblems)) problems.push(`${path} ${width}px: ${problem}`);
      }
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
      '/', '/shop', '/combos', '/listen/1', '/requests', '/tingle-test', '/sell/guide', '/login',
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
      sweep(guest, ['/', '/explore', '/help', '/tingle-test', '/recording-guide'], APP_SIZES),
      sweep(member, [
        ['/', (page) => expect(first(page, 'hero-')).toBeVisible()],
        '/combos', '/library', '/upload', '/profile', '/requests', '/editor/new',
        ['/player/1', (page) => page.getByTestId('player-timer').click()],
      ], APP_SIZES),
    ]);
    expect([...forGuest, ...forMember]).toEqual([]);
    await guest.close();
    await member.close();
  });
}
