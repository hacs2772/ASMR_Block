// @ts-check
const { test, expect, API, APP, newUser, adminToken, api, loginWeb, expectNoSideScroll, uploadApproved, acceptDialogs } = require('./helpers');

/**
 * 팔로우 · 팅글 왔어요 · 팅글 찾기 (V26). 서버 검사는 FollowTingleApiTest
 * - 크리에이터 페이지 팔로우 → 새 블록이 승인되면 알림 → 내 정보 "팔로우한 크리에이터"에서 그만두기
 * - 듣기 화면 "팅글 왔어요" → 지금 나오는 블록에 표시 / 다시 누르면 지움
 * - 팅글 찾기: 트리거마다 10초 듣고 고르기 → 나의 팅글 유형 · 친구 결과 링크 · 공유 미리보기 · 바로 듣기(베타 손님)
 */

async function creatorWithBlock(request, admin, title) {
  const creator = await newUser(request, 'follow');
  const blockId = await uploadApproved(request, creator, admin, title);
  const me = await api(request, 'GET', '/users/me', creator.token);
  return { creator, id: me.id, blockId };
}

/** 팅글 찾기 끝까지: 처음 둘은 "팅글 와요", 셋째는 "괜찮아요", 나머지는 "별로예요" */
async function runTest(page) {
  const total = Number((await page.getByTestId('tingle-count').innerText()).split('/')[1]);
  expect(total).toBeGreaterThan(2);
  for (let i = 0; i < total; i += 1) {
    await expect(page.getByTestId('tingle-count')).toContainText(`${i + 1} / ${total}`);
    await page.getByTestId(i < 2 ? 'tingle-yes' : i === 2 ? 'tingle-okay' : 'tingle-no').click();
  }
}

test('웹: 크리에이터 팔로우 → 새 블록 알림 → 내 정보에서 그만두기', async ({ page, request }) => {
  const admin = await adminToken(request);
  const a = await creatorWithBlock(request, admin, '팔로우할 사람의 첫 블록');
  const fan = await newUser(request, 'fan');
  await page.setViewportSize({ width: 360, height: 800 });
  await loginWeb(page, fan);

  await page.goto(`/creator/${a.id}`);
  await expect(page.getByTestId('creator-follow-stats')).toContainText('팔로워 0명');
  await page.getByTestId('follow-creator').click();
  await expect(page.getByTestId('follow-creator')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('follow-creator')).toContainText('팔로우 중');
  await expect(page.getByTestId('creator-follow-stats')).toContainText('팔로워 1명');
  await expectNoSideScroll(page);

  // 크리에이터가 새 블록을 올리고 승인되면 → 팬에게 알림
  await uploadApproved(request, a.creator, admin, '팔로워에게 알릴 새 블록');
  await page.reload();
  await expect(page.getByTestId('notif-count')).toHaveText('1', { timeout: 15_000 });
  await page.getByTestId('notif-bell').click();
  const panel = page.getByTestId('notif-panel');
  await expect(panel).toContainText(`@${a.creator.nickname}님이 새 블록을 올렸어요`);
  await expect(panel).toContainText('팔로워에게 알릴 새 블록');
  await expect(page.getByTestId('notif-toggle-follow')).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');

  // 내 정보: 팔로우한 크리에이터 → 그만두기
  await page.goto('/profile');
  const list = page.getByTestId('following');
  await expect(list).toContainText(a.creator.nickname);
  await expect(list).toContainText('블록 2개');
  await page.getByTestId(`unfollow-${a.id}`).click();
  await expect(list).toContainText('아직 없어요');
  await page.goto(`/creator/${a.id}`);
  await expect(page.getByTestId('follow-creator')).toContainText('팔로우');
  await expect(page.getByTestId('follow-creator')).toHaveAttribute('aria-pressed', 'false');
});

test('웹: 로그인 안 했으면 팔로우 안내만, 내 페이지에는 팔로우 버튼이 없음', async ({ page, request }) => {
  const admin = await adminToken(request);
  const a = await creatorWithBlock(request, admin, '혼자 보는 블록');
  await page.goto(`/creator/${a.id}`);
  await page.getByTestId('follow-creator').click();
  await expect(page.getByText('로그인하면 팔로우할 수 있어요')).toBeVisible();
  await loginWeb(page, a.creator);
  await page.goto(`/creator/${a.id}`);
  await expect(page.getByTestId('creator-name')).toBeVisible();
  await expect(page.getByTestId('follow-creator')).toHaveCount(0);
});

test('웹: 듣기 화면 "팅글 왔어요" → 표시하고 다시 누르면 지움 · 크리에이터 통계에 쌓임', async ({ page, request }) => {
  const admin = await adminToken(request);
  const a = await creatorWithBlock(request, admin, '팅글 오는 블록');
  const fan = await newUser(request, 'tinglefan');
  await api(request, 'POST', `/me/blocks/${a.blockId}`, fan.token);
  const combo = await api(request, 'POST', '/playlists', fan.token, {
    title: '팅글 검사 조합', isPublic: false, main: { items: [{ blockId: a.blockId, repeat: 1 }] },
  });
  await api(request, 'POST', `/playlists/${combo.id}/render`, fan.token);
  await page.setViewportSize({ width: 360, height: 800 });
  await loginWeb(page, fan);

  await page.goto(`/listen/${combo.id}`);
  const mark = page.getByTestId('tingle-mark');
  await expect(mark).toBeVisible({ timeout: 80_000 });
  await expectNoSideScroll(page);
  await mark.click();
  await expect(page.getByText('‘팅글 오는 블록’에 팅글 표시를 했어요')).toBeVisible();
  await expect(mark).toHaveAttribute('aria-pressed', 'true');

  const stats = await api(request, 'GET', '/me/uploads/stats', a.creator.token);
  expect(stats.tingles).toBe(1);
  const creator = await api(request, 'GET', `/creators/${a.id}`);
  expect(creator.tingleCount).toBe(1);

  await mark.click();
  await expect(page.getByText('팅글 표시를 지웠어요')).toBeVisible();
  await expect(mark).toHaveAttribute('aria-pressed', 'false');
  expect((await api(request, 'GET', '/me/uploads/stats', a.creator.token)).tingles).toBe(0);
});

test('웹: 팅글 찾기 → 나의 팅글 유형 → 이걸로 바로 듣기 (로그인 없이 베타 손님)', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/tingle-test');
  await expect(page.getByTestId('tingle-intro')).toContainText('팅글 찾기');
  await expectNoSideScroll(page);
  await page.getByTestId('tingle-start').click();
  await expect(page.getByTestId('tingle-step')).toBeVisible();
  await expectNoSideScroll(page);
  await runTest(page);

  const result = page.getByTestId('tingle-result');
  await expect(result).toBeVisible();
  await expect(page.getByTestId('tingle-type')).toHaveText(/형$/);
  await expect(page.getByTestId('tingle-likes')).toContainText('에 팅글이 와요');
  await expect(page.getByTestId('tingle-saved')).toContainText('로그인하면');
  await expectNoSideScroll(page);

  await page.getByTestId('tingle-listen').click();
  await page.waitForURL(/\/listen\/\d+/, { timeout: 30_000 });
  await expect(page.getByTestId('listen-title')).toBeVisible();
});

test('웹: 로그인한 사람은 결과가 내 취향에 저장 · 다 별로면 상점 안내', async ({ page, request }) => {
  const user = await newUser(request, 'tingletest');
  await loginWeb(page, user);
  await page.goto('/tingle-test');
  await page.getByTestId('tingle-start').click();
  await runTest(page);
  await expect(page.getByTestId('tingle-saved')).toContainText('내 취향에 담았어요');

  await page.getByTestId('tingle-retry').click();
  const total = Number((await page.getByTestId('tingle-count').innerText()).split('/')[1]);
  for (let i = 0; i < total; i += 1) await page.getByTestId('tingle-no').click();
  await expect(page.getByTestId('tingle-none')).toContainText('아직 팅글 오는 소리를 못 찾았어요');
});

test('웹: 친구 결과 링크 → 친구 결과 먼저 · 공유 미리보기 카드', async ({ page, request }) => {
  await page.goto('/tingle-test?r=rain,tap');
  await expect(page.getByTestId('tingle-friend')).toContainText('친구는');
  await expect(page.getByTestId('tingle-friend')).toContainText('팅글이 와요');

  const share = await request.get(`${API.replace(/\/api\/v1$/, '')}/s/t?r=rain,tap`);
  expect(share.ok()).toBeTruthy();
  const html = await share.text();
  expect(html).toContain('og:title');
  expect(html).toContain('/tingle-test?r=rain,tap');
  const card = await request.get(`${API.replace(/\/api\/v1$/, '')}/s/t/card.jpg?r=rain,tap`);
  expect(card.headers()['content-type']).toContain('image/jpeg');

  // 영어 화면
  await page.goto('/tingle-test?lang=en');
  await expect(page.getByTestId('tingle-intro')).toContainText('Find your tingles');
});

test.describe('앱', () => {
  test.use({ baseURL: APP, viewport: { width: 360, height: 800 } });

  test.beforeEach(async ({ request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
  });

  test('앱: 팅글 찾기 → 결과 · 크리에이터 팔로우 → 내 정보 팔로우한 크리에이터', async ({ page, request }) => {
    const admin = await adminToken(request);
    const a = await creatorWithBlock(request, admin, '앱에서 팔로우할 블록');
    const fan = await newUser(request, 'appfan');
    acceptDialogs(page);
    await page.goto('/');
    await page.getByTestId('home-login').click();
    await page.getByPlaceholder('email@example.com').fill(fan.email);
    await page.locator('input[type="password"]').fill(fan.password);
    await page.getByTestId('submit').click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));

    await page.goto('/tingle-test');
    await expect(page.getByTestId('tingle-intro')).toBeVisible();
    await page.getByTestId('tingle-start').click();
    await runTest(page);
    await expect(page.getByTestId('tingle-type')).toHaveText(/형$/);
    await expect(page.getByTestId('tingle-saved')).toContainText('내 취향에 담았어요');
    await expectNoSideScroll(page);

    await page.goto(`/creator/${a.id}`);
    await expect(page.getByTestId('creator-follow-stats')).toContainText('팔로워 0명');
    await page.getByTestId('follow-creator').click();
    await expect(page.getByTestId('creator-follow-stats')).toContainText('팔로워 1명');
    await expect(page.getByTestId('follow-creator')).toContainText('팔로우 중');

    await page.goto('/profile');
    await page.getByTestId('open-following').click();
    await expect(page.getByTestId('following')).toContainText(a.creator.nickname);

    await page.goto('/notifications');
    await expect(page.getByTestId('notif-toggle-follow')).toBeVisible();
  });
});
