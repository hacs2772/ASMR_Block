// @ts-check
const path = require('path');
const { test, expect, API, APP, newUser, adminToken, api, loginWeb, expectNoSideScroll, acceptDialogs } = require('./helpers');

const PHOTO = path.join(__dirname, '..', '..', 'frontend', 'public', 'icon-192.png');

/** 크리에이터 소개(V28): 내 정보에서 사진·한 줄 소개·링크 → 크리에이터 페이지에 보임 */
test('크리에이터 소개 꾸미기 → 크리에이터 페이지에 사진·소개·링크', async ({ page, request }) => {
  const user = await newUser(request, 'bio');
  const me = await api(request, 'GET', '/users/me', user.token);
  await loginWeb(page, user);
  await page.goto('/profile#creator-profile');
  const card = page.getByTestId('creator-profile');
  await expect(card).toBeVisible();

  await page.getByTestId('cprofile-photo-input').setInputFiles(PHOTO);
  await expect(page.getByTestId('cprofile-photo-remove')).toBeVisible({ timeout: 20_000 });

  await page.getByTestId('cprofile-bio').fill('밤마다 빗소리를 녹음해요');
  await page.getByTestId('cprofile-link-0').fill('youtube.com/@asmrblock-e2e');
  await page.getByTestId('cprofile-save').click();
  await expect.poll(async () => (await api(request, 'GET', '/users/me', user.token)).bio).toBe('밤마다 빗소리를 녹음해요');
  const saved = await api(request, 'GET', '/users/me', user.token);
  expect(saved.links).toEqual(['https://youtube.com/@asmrblock-e2e']);
  await expectNoSideScroll(page);

  await page.goto(`/creator/${me.id}`);
  await expect(page.getByTestId('creator-bio')).toHaveText('밤마다 빗소리를 녹음해요');
  await expect(page.getByTestId('creator-avatar')).toBeVisible();
  const link = page.getByTestId('creator-links').getByTestId('creator-link');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute('href', 'https://youtube.com/@asmrblock-e2e');
  await expect(page.getByTestId('creator-edit-profile')).toBeVisible();

  // 링크처럼 생긴 소개는 막힘
  const bad = await request.put(`${API}/users/me`, {
    headers: { Authorization: `Bearer ${user.token}` }, data: { bio: 'www.spam.example 들어오세요' },
  });
  expect(bad.status()).toBe(400);
});

/** 블록마다 소리 위치·크기(V29): 편집기에서 블록을 골라 왼쪽 귀·70% → 표시 + 저장 */
test('블록 소리 위치·크기: 왼쪽 귀 70% → 블록 위 표시 · 조합에 저장', async ({ page, request }) => {
  const user = await newUser(request, 'pan');
  const free = await api(request, 'GET', '/blocks?free=true&size=4');
  const ids = free.content.slice(0, 2).map((b) => b.id);
  for (const id of ids) await api(request, 'POST', `/me/blocks/${id}`, user.token);

  await loginWeb(page, user);
  await page.goto('/create');
  for (const id of ids) {
    const tile = page.getByTestId(`tile-${id}`);
    await tile.scrollIntoViewIfNeeded();
    await tile.click();
  }
  const first = page.getByTestId(`brick-main-${ids[0]}`);
  await first.click();
  await expect(page.getByTestId('block-sound')).toBeVisible();
  await page.getByTestId('pan-left').click();
  await page.getByTestId('vol-70').click();
  await expect(first.getByTestId('sound-badge')).toHaveText('L 70%');
  await expect(page.getByTestId(`brick-main-${ids[1]}`).getByTestId('sound-badge')).toHaveCount(0);
  await expectNoSideScroll(page);

  await page.getByTestId('title-input').fill('왼쪽 귀 조합');
  await page.getByTestId('save').click();
  await page.waitForURL(/\/listen\/\d+/);
  const id = Number(page.url().match(/\/listen\/(\d+)/)?.[1]);
  const combo = await api(request, 'GET', `/playlists/${id}`, user.token);
  expect(combo.main.items[0]).toMatchObject({ blockId: ids[0], pan: -100, volume: 70 });
  expect(combo.main.items[1]).toMatchObject({ blockId: ids[1], pan: 0, volume: 100 });

  // 다시 열면 표시가 그대로
  await page.goto(`/create/${id}`);
  await expect(page.getByTestId(`brick-main-${ids[0]}`).getByTestId('sound-badge')).toHaveText('L 70%');
});

/** 오류 기록(V27): 웹·앱이 보낸 오류 → 관리자 오류 탭 (같은 오류는 한 줄로 묶어 횟수) */
test('오류 기록: 보낸 오류가 관리자 오류 탭에 묶여 보이고 해결 표시', async ({ page, request }) => {
  const message = `TypeError: e2e ${Date.now().toString(36)} is not a function`;
  for (let i = 0; i < 2; i += 1) {
    const res = await request.post(`${API}/client-errors`, {
      data: { client: 'web', kind: 'error', message, stack: 'at e2e (main.js:1:1)', page: '/create' },
    });
    expect(res.status()).toBe(202);
  }
  const bad = await request.post(`${API}/client-errors`, { data: { client: 'desktop', message: 'x' } });
  expect(bad.status()).toBe(400);

  const admin = await adminToken(request);
  const list = await api(request, 'GET', '/admin/client-errors?resolved=false&size=100', admin);
  const row = list.content.find((r) => r.message === message);
  expect(row).toMatchObject({ client: 'web', hits: 2, resolved: false });

  await loginWeb(page, { email: 'admin@asmrblock.com', password: 'password123' });
  await page.goto('/admin');
  await page.getByTestId('admin-tab-errors').click();
  const item = page.getByTestId(`client-error-${row.id}`);
  await expect(item).toContainText(message);
  await expect(item.getByTestId('client-error-hits')).toHaveText('2번');
  await page.getByTestId(`client-error-resolve-${row.id}`).click();
  await expect.poll(async () => {
    const all = await api(request, 'GET', '/admin/client-errors?resolved=true&size=100', admin);
    return all.content.some((r) => r.id === row.id);
  }).toBe(true);
});

/** 휴대폰 알림 토큰(V30) · 코인 충전(꺼진 채로) API */
test('휴대폰 알림 토큰 등록·삭제 · 코인 충전은 아직 닫힘', async ({ request }) => {
  const user = await newUser(request, 'push');
  const token = `ExponentPushToken[e2e${Date.now().toString(36)}abcd]`;
  await api(request, 'PUT', '/me/push-token', user.token, { token, platform: 'android' });
  const wrong = await request.put(`${API}/me/push-token`, {
    headers: { Authorization: `Bearer ${user.token}` }, data: { token: 'not-a-token', platform: 'android' },
  });
  expect(wrong.status()).toBe(400);
  await api(request, 'DELETE', `/me/push-token?token=${encodeURIComponent(token)}`, user.token);

  const packs = await api(request, 'GET', '/coins/packs');
  expect(packs).toMatchObject({ enabled: false, packs: [] });
  const charge = await request.post(`${API}/me/coins/charge`, {
    headers: { Authorization: `Bearer ${user.token}` },
    data: { platform: 'android', productId: 'coins_100', purchaseToken: 'abc' },
  });
  expect(charge.status()).toBe(403);
});

test.describe('앱', () => {
  test.use({ baseURL: APP, viewport: { width: 360, height: 800 } });

  test.beforeEach(async ({ request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
  });

  test('앱: 알림 화면의 휴대폰으로도 받기는 설치용 앱에서만 · 내 정보 크리에이터 소개 저장', async ({ page, request }) => {
    const user = await newUser(request, 'appbio');
    acceptDialogs(page);
    await page.goto('/');
    await page.getByTestId('home-login').click();
    await page.getByPlaceholder('email@example.com').fill(user.email);
    await page.locator('input[type="password"]').fill(user.password);
    await page.getByTestId('submit').click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));

    await page.goto('/notifications');
    const phone = page.getByTestId('notif-toggle-phone');
    await expect(phone).toBeVisible();
    await expect(phone).toBeDisabled();
    await expect(page.getByText('설치용 앱에서 켤 수 있어요.')).toBeVisible();
    await expectNoSideScroll(page);

    await page.goto('/profile');
    await page.getByTestId('open-creator-profile').click();
    await expect(page.getByTestId('creator-profile')).toBeVisible();
    await page.getByTestId('cprofile-bio').fill('앱에서 쓴 소개예요');
    await page.getByTestId('cprofile-link-0').fill('instagram.com/asmrblock_e2e');
    await page.getByTestId('cprofile-save').click();
    await expect.poll(async () => (await api(request, 'GET', '/users/me', user.token)).bio).toBe('앱에서 쓴 소개예요');
    const saved = await api(request, 'GET', '/users/me', user.token);
    expect(saved.links).toEqual(['https://instagram.com/asmrblock_e2e']);
    await expectNoSideScroll(page);
  });
});
