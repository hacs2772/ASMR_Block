// @ts-check
const { test, expect, api, newUser, loginWeb } = require('./helpers');

/** 처음 온 사람 눈으로: 재생 버튼이 바로 보이는지, 안내 창의 그림이 다 나온 뒤에 뜨는지 */

for (const [name, size] of /** @type {const} */ ([
  ['작은 휴대폰', { width: 360, height: 600 }],
  ['휴대폰', { width: 390, height: 664 }],
  ['PC', { width: 1280, height: 720 }],
])) {
  test(`듣기 화면(${name}): 넘기지 않아도 재생 버튼이 보이고, 의견 버튼이 가리지 않음`, async ({ page, request }) => {
    const user = await newUser(request);
    // 이름이 길어도 밀려나지 않아야 함
    const combo = await api(request, 'POST', '/playlists/quick-start', user.token, { triggers: ['rain'], listenMinutes: 60, title: '비 오는 날 창가에서 책 읽다 잠드는 밤' });
    await page.setViewportSize(size);
    await loginWeb(page, user);
    await page.goto(`/listen/${combo.id}`);
    const play = page.getByTestId('listen-play');
    await expect(play).toBeVisible({ timeout: 80_000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(play).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('feedback-fab')).toHaveCount(0);
  });
}

test.describe('처음 안내 창', () => {
  /** 안내를 아직 안 본 브라우저 */
  const fresh = async (/** @type {import('@playwright/test').Browser} */ browser) => {
    const context = await browser.newContext();
    return { context, page: await context.newPage() };
  };

  test('첫 화면은 가리지 않고, "내 블록 쌓기"를 누르면 한 번만 뜸', async ({ browser }) => {
    const { context, page } = await fresh(browser);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('guide-modal')).toHaveCount(0);
    await expect(page.getByTestId('feedback-fab')).toHaveCount(0); // 첫 화면의 안내 글을 가리지 않음
    await page.getByTestId('make-combo').click();
    await page.waitForURL('**/create');
    await expect(page.getByTestId('guide-modal')).toBeVisible();
    await expect(page.getByTestId('guide-modal').locator('.guide-dot')).toHaveCount(5); // 처음 안내 + 고치는 법
    await page.getByTestId('guide-skip').click();
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('guide-modal')).toHaveCount(0);
    await page.goto('/create');
    await page.waitForTimeout(2000);
    await expect(page.getByTestId('guide-modal')).toHaveCount(0);
    await context.close();
  });

  test('블록 둘러보기부터 누르면 상점에서 뜨고, 조합 만들기에서는 쌓는 법만', async ({ browser }) => {
    const { context, page } = await fresh(browser);
    await page.goto('/');
    await page.getByTestId('hero-browse').click();
    await page.waitForURL('**/shop');
    await expect(page.getByTestId('guide-modal').locator('.guide-dot')).toHaveCount(4);
    await page.getByTestId('guide-skip').click();
    await page.goto('/create');
    await expect(page.getByTestId('guide-modal').locator('.guide-dot')).toHaveCount(2);
    await context.close();
  });

  test('사진을 다 받은 뒤에 떠서 블록이 까만 네모로 보이지 않음', async ({ browser }) => {
    const { context, page } = await fresh(browser);
    /** @type {(() => void)[]} */
    const held = [];
    let hold = true;
    // 안내 첫 장에 나오는 사진만 붙잡아 둠
    await page.route(/\/static\/media\/(rain|tap|leaves|night)[^/]*\.webp$/, async (route) => {
      if (hold) await new Promise((done) => { held.push(() => done(undefined)); });
      await route.continue().catch(() => {});
    });
    await page.goto('/create', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => held.length).toBeGreaterThan(0);
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('guide-modal')).toHaveCount(0);
    hold = false;
    held.forEach((go) => go());
    await expect(page.getByTestId('guide-modal')).toBeVisible();
    await context.close();
  });

  test('사진이 끝내 안 와도 안내는 뜨고, 그전에 다른 화면으로 가면 안 뜸', async ({ browser }) => {
    const { context, page } = await fresh(browser);
    await page.route(/\/static\/media\/.*\.webp$/, () => {}); // 영영 대답 없음
    await page.goto('/create', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('shelf')).toBeVisible();
    await page.waitForTimeout(1000);
    await page.locator('a[href="/guide"]').first().evaluate((/** @type {HTMLElement} */ a) => a.click());
    await page.waitForURL('**/guide');
    await page.waitForTimeout(6500);
    await expect(page.getByTestId('guide-modal')).toHaveCount(0);
    await page.goto('/create', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('guide-modal')).toBeVisible({ timeout: 10_000 });
    await context.close();
  });
});
