// @ts-check
const { test, expect, newUser, api, loginWeb } = require('./helpers');

/**
 * 웹 플레이어: 듣기 화면을 나가도 소리가 이어지고(아래 띠), 인터넷이 끊겼다 돌아오면 듣던 자리부터 다시.
 * 아이폰 홈 화면에서 연 사이트(주소창·뒤로 버튼 없음)에는 머리글에 뒤로 버튼
 */

async function readyCombo(request, user, title = '이어 듣는 밤') {
  await api(request, 'POST', '/me/blocks/1', user.token);
  const combo = await api(request, 'POST', '/playlists', user.token, {
    title, isPublic: false, listenMinutes: 60, main: { items: [{ blockId: 1, repeat: 1 }] },
  });
  await api(request, 'POST', `/playlists/${combo.id}/render`, user.token);
  await expect.poll(async () => (await api(request, 'GET', `/playlists/${combo.id}/render`, user.token)).status, { timeout: 60_000 }).toBe('DONE');
  return combo;
}

const sound = (page) => page.getByTestId('listen-audio').evaluate((/** @type {HTMLAudioElement} */ a) => ({ paused: a.paused, at: a.currentTime }));

test('듣다가 다른 화면으로 가도 이어지고, 아래 띠에서 멈추고 돌아가고 닫음', async ({ page, request }) => {
  const user = await newUser(request, 'player');
  const combo = await readyCombo(request, user);
  await loginWeb(page, user);
  await page.goto(`/listen/${combo.id}`);
  await page.getByTestId('listen-play').click();
  await expect.poll(async () => (await sound(page)).at).toBeGreaterThan(0);
  await expect(page.getByTestId('player-bar')).toHaveCount(0); // 듣기 화면에는 큰 조절판이 있으니 띠는 없음

  await page.locator('a[href="/shop"]:visible').first().click();
  const bar = page.getByTestId('player-bar');
  await expect(bar).toContainText('이어 듣는 밤');
  await expect(bar).toContainText('뒤에 스르르 꺼져요');
  expect((await sound(page)).paused).toBe(false);

  // 블록을 들어 보면 조합은 멈춤 (소리가 겹치지 않게)
  await page.locator('[data-testid^="preview-"]:visible').first().click();
  await expect(page.getByTestId('now-bar')).toBeVisible();
  await expect.poll(async () => (await sound(page)).paused).toBe(true);
  await page.getByTestId('now-stop').click();
  await expect(bar).toContainText('멈춤');

  await page.getByTestId('player-bar-toggle').click();
  await expect.poll(async () => (await sound(page)).paused).toBe(false);
  await page.getByTestId('player-bar-open').click();
  await expect(page).toHaveURL(new RegExp(`/listen/${combo.id}$`));
  await expect(page.getByTestId('listen-play')).toHaveAttribute('aria-label', '멈춤');

  await page.goBack();
  await page.getByTestId('player-bar-close').click();
  await expect(bar).toHaveCount(0);
  expect((await sound(page)).paused).toBe(true);
});

test('다른 조합 화면을 열어 봐도 듣던 소리는 그대로, 재생을 누르면 바뀜', async ({ page, request }) => {
  const user = await newUser(request, 'player');
  const a = await readyCombo(request, user, '첫째 조합');
  const b = await readyCombo(request, user, '둘째 조합');
  await loginWeb(page, user);
  await page.goto(`/listen/${a.id}`);
  await page.getByTestId('listen-play').click();
  await expect.poll(async () => (await sound(page)).paused).toBe(false);
  await page.evaluate((id) => { window.history.pushState({}, '', `/listen/${id}`); window.dispatchEvent(new PopStateEvent('popstate')); }, b.id);
  await expect(page.getByTestId('listen-title')).toHaveText('둘째 조합');
  await expect(page.getByTestId('listen-play')).toHaveAttribute('aria-label', '재생');
  await expect(page.getByTestId('player-bar')).toContainText('첫째 조합');
  expect((await sound(page)).paused).toBe(false);
  await page.getByTestId('listen-play').click();
  await expect(page.getByTestId('listen-play')).toHaveAttribute('aria-label', '멈춤');
  await expect(page.getByTestId('player-bar')).toHaveCount(0);
});

test('인터넷이 끊겼다 돌아오면 듣던 자리부터 이어짐', async ({ page, request }) => {
  const user = await newUser(request, 'player');
  const combo = await readyCombo(request, user);
  await loginWeb(page, user);
  await page.goto(`/listen/${combo.id}`);
  await page.getByTestId('listen-play').click();
  await expect.poll(async () => (await sound(page)).at).toBeGreaterThan(0);
  await page.getByTestId('listen-audio').evaluate((/** @type {HTMLAudioElement} */ a) => { a.currentTime = 40; });
  await expect.poll(async () => (await sound(page)).at).toBeGreaterThan(40);

  await page.route('**/playlists/*/render', (r) => r.abort());
  await page.route('**/files/renders/**', (r) => r.abort());
  // 듣던 소리 파일을 더 못 받게 됨
  await page.getByTestId('listen-audio').evaluate((/** @type {HTMLAudioElement} */ a) => { a.src += '?lost'; });
  await expect(page.getByText('인터넷을 기다리는 중')).toBeVisible();
  // 멈춘 것으로 보이지 않게 (누르면 그만 기다림)
  await expect(page.getByTestId('listen-play')).toHaveAttribute('aria-label', '멈춤');

  await page.unrouteAll();
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('뒤에 스르르 꺼져요')).toBeVisible();
  await expect.poll(async () => (await sound(page)).at).toBeGreaterThan(40);
  expect((await sound(page)).paused).toBe(false);
});

test('끊긴 채 멈추면 그대로 멈춰 있고, 다시 누르면 듣던 자리부터', async ({ page, request }) => {
  const user = await newUser(request, 'player');
  const combo = await readyCombo(request, user);
  await loginWeb(page, user);
  await page.goto(`/listen/${combo.id}`);
  await page.getByTestId('listen-play').click();
  await page.getByTestId('listen-audio').evaluate((/** @type {HTMLAudioElement} */ a) => { a.currentTime = 40; });
  await expect.poll(async () => (await sound(page)).at).toBeGreaterThan(40);
  await page.route('**/files/renders/**', (r) => r.abort());
  await page.getByTestId('listen-audio').evaluate((/** @type {HTMLAudioElement} */ a) => { a.src += '?lost'; });
  await expect(page.getByText('인터넷을 기다리는 중')).toBeVisible();
  await page.getByTestId('listen-play').click();
  await expect(page.getByTestId('listen-play')).toHaveAttribute('aria-label', '재생');
  await page.unrouteAll();
  await page.waitForTimeout(3000); // 멈춘 뒤에는 저절로 다시 틀지 않음
  expect((await sound(page)).paused).toBe(true);
  await page.getByTestId('listen-play').click();
  await expect.poll(async () => (await sound(page)).paused).toBe(false);
  await expect.poll(async () => (await sound(page)).at).toBeGreaterThan(39.5);
});

test('듣는 중 잠들기 타이머: 고르고, 끄고, 다른 화면에도 보임', async ({ page, request }) => {
  const user = await newUser(request, 'player');
  const combo = await readyCombo(request, user);
  await loginWeb(page, user);
  await page.goto(`/listen/${combo.id}`);
  await page.getByTestId('listen-play').click();
  await expect(page.getByTestId('sleep-timer-now')).toHaveText('1시간');
  await page.getByTestId('sleep-timer').click();
  await page.getByTestId('sleep-timer-15').click();
  await expect(page.getByTestId('sleep-timer-now')).toHaveText('15분');
  await expect(page.getByText(/^1[45]분( \d+초)? 뒤에 스르르 꺼져요$/)).toBeVisible();
  await page.locator('a[href="/shop"]:visible').first().click();
  await expect(page.getByTestId('player-bar')).toContainText('15분 뒤에');
  await page.getByTestId('player-bar-open').click();
  await page.getByTestId('sleep-timer').click();
  await page.getByTestId('sleep-timer-0').click();
  await expect(page.getByTestId('sleep-timer-now')).toHaveText('꺼짐');
  await expect(page.getByText('뒤에 스르르 꺼져요')).toHaveCount(0);
  expect((await sound(page)).paused).toBe(false);
});

test('듣던 조합을 지우면 소리도 띠도 사라지고, 인터넷이 끊기면 조합이 없다고 하지 않음', async ({ page, request }) => {
  const user = await newUser(request, 'player');
  const a = await readyCombo(request, user, '지울 조합');
  await readyCombo(request, user, '남는 조합');
  await loginWeb(page, user);
  await page.goto(`/listen/${a.id}`);
  await page.getByTestId('listen-play').click();
  await expect.poll(async () => (await sound(page)).paused).toBe(false);
  await page.evaluate(() => { window.history.pushState({}, '', '/me/combos'); window.dispatchEvent(new PopStateEvent('popstate')); });
  await expect(page.getByTestId('player-bar')).toContainText('지울 조합');
  page.once('dialog', (d) => d.accept());
  await page.getByTestId(`my-combo-${a.id}`).getByRole('button', { name: '삭제' }).click();
  await expect(page.getByTestId('player-bar')).toHaveCount(0);
  expect((await sound(page)).paused).toBe(true);
  await expect(page.getByTestId(`my-combo-${a.id}`)).toHaveCount(0);

  await page.route(/\/api\/v1\/playlists\?/, (r) => r.abort());
  await page.reload();
  await expect(page.getByTestId('load-failed')).toContainText('인터넷에 연결되지 않았어요');
  await page.unrouteAll();
  await page.getByTestId('load-retry').click();
  await expect(page.getByText('남는 조합')).toBeVisible();
});

test.describe('아이폰 홈 화면에서 연 사이트', () => {
  test.use({
    viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  });
  test('머리글에 뒤로 버튼, 처음 열면 쓰던 계정으로 로그인 안내', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window.navigator, 'standalone', { get: () => true });
      localStorage.setItem('asmr.guide.welcome.v1', 'done');
    });
    await page.goto('/');
    await expect(page.getByTestId('return-banner')).toBeVisible();
    await expect(page.getByTestId('nav-back')).toHaveCount(0); // 홈에서는 돌아갈 곳이 없음
    await page.getByTestId('return-banner').getByRole('link').click();
    await expect(page).toHaveURL(/\/login/);
    await page.getByTestId('nav-back').click();
    await expect(page).toHaveURL(/:\d+\/$/);
    // 바로 연 화면이면 홈으로
    await page.goto('/terms');
    await page.getByTestId('nav-back').click();
    await expect(page).toHaveURL(/:\d+\/$/);
  });
});
