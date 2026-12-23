// @ts-check
const { test, expect, APP, newUser, api, loginWeb, loginApp } = require('./helpers');

/**
 * 잠 기록: 내 정보 "최근 7일 잠 기록"에서 어젯밤을 눌러 😴 기록 (언제나),
 * 아침 "어젯밤 잘 잤어요?" 카드 (방금 튼 조합이 '어젯밤'이 되는 한국 시간 새벽 4시~오후 5시에만 — 그 밖엔 건너뜀, 시간 계산은 백엔드 SleepApiTest)
 */

const kstHour = () => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
const yesterdayKst = () => {
  const now = new Date(Date.now() + 9 * 3600 * 1000 - 24 * 3600 * 1000);
  return now.toISOString().slice(0, 10);
};

async function listener(request) {
  const user = await newUser(request, 'sleep');
  await api(request, 'POST', '/me/blocks/1', user.token);
  const combo = await api(request, 'POST', '/playlists', user.token, { title: '비 오는 밤', isPublic: false, main: { items: [{ blockId: 1, repeat: 2 }] } });
  await api(request, 'POST', `/playlists/${combo.id}/play`, user.token);
  return user;
}

test('웹 내 정보: 최근 7일에서 어젯밤을 눌러 "잘 잤어요" 기록', async ({ page, request }) => {
  const user = await newUser(request, 'sleep');
  await loginWeb(page, user);
  await page.goto('/profile');
  const week = page.getByTestId('sleep-week');
  await expect(week).toContainText('최근 7일 잠 기록');
  await page.getByTestId(`sleep-night-${yesterdayKst()}`).click();
  await page.getByTestId('sleep-rate-good').click();
  await expect(page.getByTestId(`sleep-night-${yesterdayKst()}`)).toHaveAttribute('aria-label', /잘 잤어요/);
});

test('웹 홈: 아침에 "어젯밤 잘 잤어요?" → 잘 잤어요 → 고마워요 (한국 시간 4~17시만)', async ({ page, request }) => {
  const h = kstHour();
  test.skip(h < 4 || h >= 17, '방금 튼 조합이 "어젯밤"이 되는 시간이 아니에요');
  const user = await listener(request);
  await loginWeb(page, user);
  await page.goto('/');
  await expect(page.getByTestId('sleep-check')).toContainText('어젯밤 잘 잤어요?');
  await page.getByTestId('sleep-good').click();
  await expect(page.getByTestId('sleep-thanks')).toContainText('좋아요!');
  await page.reload();
  await expect(page.getByTestId('sleep-check')).toHaveCount(0);
});

test.describe('앱', () => {
  test.use({ baseURL: APP, viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
  });

  test('앱: 내 정보 최근 7일 기록 · (4~17시면) 홈 아침 카드 건너뛰기', async ({ page, request }) => {
    const h = kstHour();
    const morning = h >= 4 && h < 17;
    const user = morning ? await listener(request) : await newUser(request, 'sleep');
    await loginApp(page, user);
    if (morning) {
      await expect(page.getByTestId('sleep-check')).toBeVisible();
      await page.getByTestId('sleep-skip').click();
      await expect(page.getByTestId('sleep-check')).toHaveCount(0);
    }
    await page.getByTestId('open-profile').filter({ visible: true }).first().click();
    await expect(page.getByTestId('sleep-week')).toBeVisible();
    await page.getByTestId(`sleep-night-${yesterdayKst()}`).click();
    await page.getByTestId('sleep-rate-bad').click();
    await expect(page.getByTestId(`sleep-night-${yesterdayKst()}`)).toHaveAttribute('aria-label', /못 잤어요/);
  });

  test('앱: 밤새 켜 둔 앱을 아침에 다시 열면 카드가 뜨고, 자는 동안에는 서버에 묻지 않음', async ({ page, request }) => {
    const user = await newUser(request, 'night');
    // 아침이 언제 오는지는 이 검사가 정함 (진짜 시간 계산은 백엔드 SleepApiTest)
    let pending = null;
    let asked = 0;
    await page.route('**/api/v1/me/sleep/pending', (route) => route.fulfill({ json: { success: true, message: null, data: pending } }));
    await page.route('**/api/v1/me/sleep/nights/**', (route) => route.fulfill({ json: { success: true, message: null, data: null } }));
    await page.route('**/api/v1/me/notifications/summary', (route) => { asked += 1; return route.continue(); });
    const night = (date) => ({ night: date, combos: [{ id: 1, title: '비 오는 밤', minutes: 480 }] });
    // 휴대폰 화면을 끄고 켜는 것: 브라우저에서는 가려짐·보임. 휴대폰처럼 window에는 알리지 않음
    const turn = (state) => page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
    const sleepUntilMorning = async (date) => {
      await turn('hidden');
      const before = asked;
      pending = night(date);
      await page.clock.fastForward('08:00:00');
      await page.waitForTimeout(500);
      expect(asked, '자는 동안 알림 수를 물어봄').toBe(before);
      await turn('visible');
    };

    await page.clock.install();
    await loginApp(page, user);
    await expect(page.getByTestId('tonight')).toBeVisible();
    await expect(page.getByTestId('sleep-check')).toHaveCount(0);

    await sleepUntilMorning('2026-01-01');
    await expect(page.getByTestId('sleep-check')).toContainText('어젯밤 잘 잤어요?');
    await page.getByTestId('sleep-good').click();
    await expect(page.getByTestId('sleep-thanks')).toBeVisible();

    // 끄지 않고 하루가 더 지나면 또 물어봄 (어제의 고마워요가 남아 있지 않음)
    await sleepUntilMorning('2026-01-02');
    await expect(page.getByTestId('sleep-check')).toBeVisible();
    await expect(page.getByTestId('sleep-thanks')).toHaveCount(0);
  });
});
