// @ts-check
const { test, expect, APP, newUser, adminToken, api, loginWeb, uploadApproved } = require('./helpers');

/**
 * 같은 조합을 화면(앱)을 안 끄고 다음 날 밤에 또 틀기: 잠들기 타이머가 새로 시작되고, 재생 기록도 다시 보냄
 * (예전엔 둘째 날부터 타이머 없이 밤새 나오고, 아침 "어젯밤 잘 잤어요?"도 안 나왔음).
 * 시계는 page.clock으로 앞으로 돌림
 */

const DAY = 24 * 3600 * 1000;

async function nightCombo(request, user, extra = {}) {
  await api(request, 'POST', '/me/blocks/1', user.token);
  const combo = await api(request, 'POST', '/playlists', user.token, {
    title: '매일 듣는 밤', isPublic: false, listenMinutes: 60, main: { items: [{ blockId: 1, repeat: 1 }] }, ...extra,
  });
  await api(request, 'POST', `/playlists/${combo.id}/render`, user.token);
  await expect.poll(async () => (await api(request, 'GET', `/playlists/${combo.id}/render`, user.token)).status, { timeout: 60_000 }).toBe('DONE');
  return combo;
}

/** 재생 기록(POST /playlists/{id}/play)을 보낸 횟수 */
function countPlays(page, id) {
  const count = { plays: 0 };
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith(`/playlists/${id}/play`)) count.plays += 1; });
  return count;
}

test('웹 듣기: 화면을 켜 둔 채 다음 날 다시 틀면 타이머도 새로, 재생 기록도 다시', async ({ page, request }) => {
  const user = await newUser(request, 'replay');
  const combo = await nightCombo(request, user);
  await loginWeb(page, user);
  await page.clock.install();
  await page.goto(`/listen/${combo.id}`);
  const count = countPlays(page, combo.id);
  const button = page.getByTestId('listen-play');
  const audio = page.getByTestId('listen-audio');
  const paused = () => audio.evaluate((/** @type {HTMLAudioElement} */ a) => a.paused);
  // 화면이 멈춤·재생을 알아챈 뒤에(버튼 글씨) 다음으로 — 멈추자마자 시계를 돌리면 멈춘 시각도 내일이 됨
  const waitPaused = async () => { await expect(button).toHaveAttribute('aria-label', '재생'); expect(await paused()).toBe(true); };
  const waitPlaying = async () => { await expect(button).toHaveAttribute('aria-label', '멈춤'); expect(await paused()).toBe(false); };

  await button.click();
  await waitPlaying();
  await expect(page.getByText(/(1시간|59분( \d+초)?) 뒤에 스르르/)).toBeVisible();
  expect(count.plays).toBe(1);
  await button.click();
  await waitPaused();
  // 잠깐 멈췄다 이어 듣기는 새로 세지 않음
  await button.click();
  await waitPlaying();
  await button.click();
  await waitPaused();
  expect(count.plays).toBe(1);

  await page.clock.fastForward(DAY);
  await button.click();
  await expect.poll(() => count.plays).toBe(2);
  await expect(page.getByText(/(1시간|59분( \d+초)?) 뒤에 스르르/)).toBeVisible();
  // 어젯밤 타이머 때문에 바로 꺼지지 않음
  await page.clock.runFor(3000);
  expect(await paused()).toBe(false);
});

test.describe('앱', () => {
  test.use({ baseURL: APP, viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
  });

  async function loginApp(page, user) {
    await page.goto('/');
    await page.getByTestId('home-login').click();
    await page.getByPlaceholder('email@example.com').fill(user.email);
    await page.locator('input[type="password"]').fill(user.password);
    await page.getByTestId('submit').click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  }

  test('앱을 안 끄고 다음 날 다시 틀면 타이머도 새로, 재생 기록도 다시', async ({ page, request }) => {
    const user = await newUser(request, 'replay');
    const combo = await nightCombo(request, user);
    const count = countPlays(page, combo.id);
    await page.clock.install();
    await loginApp(page, user);
    await page.getByTestId(`hero-${combo.id}`).click();
    const pause = page.getByRole('button', { name: /^(멈춤|일시정지)$/ }).last();
    const play = page.getByRole('button', { name: /^재생$/ }).last();
    await expect(pause).toBeVisible();
    await expect(page.getByText(/(1시간|59분) 뒤에 스르르/)).toBeVisible();
    await expect.poll(() => count.plays).toBe(1);

    // 한 시간이 지나 타이머가 다 됨 → 저절로 멈춤
    await page.clock.fastForward(61 * 60 * 1000);
    await expect(play).toBeVisible();
    await expect(page.getByText(/뒤에 스르르/)).toHaveCount(0);

    await page.clock.fastForward(DAY);
    await play.click();
    await expect(pause).toBeVisible();
    await expect(page.getByText(/(1시간|59분) 뒤에 스르르/)).toBeVisible();
    await expect.poll(() => count.plays).toBe(2);
    await page.clock.runFor(3000);
    await expect(pause).toBeVisible();
  });

  test('인터넷이 끊겨 소리를 못 받으면 기다렸다가, 돌아오면 저절로 나옴. 기다리는 중에 누르면 멈춤', async ({ page, request }) => {
    const user = await newUser(request, 'replay');
    const combo = await nightCombo(request, user);
    await loginApp(page, user);
    await page.route('**/files/renders/**', (r) => r.abort());
    await page.goto(`/player/${combo.id}`);
    const button = page.getByTestId('player-play');
    await button.click();
    await expect(page.getByText('인터넷을 기다리는 중')).toBeVisible();
    await expect(button).toHaveAttribute('aria-label', '일시정지');
    await page.unrouteAll();
    await expect(page.getByText(/뒤에 스르르/)).toBeVisible();
    await expect(page.getByText('0:02', { exact: true })).toBeVisible();

    await page.route('**/files/renders/**', (r) => r.abort());
    await page.reload();
    await button.click();
    await expect(page.getByText('인터넷을 기다리는 중')).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute('aria-label', '재생');
    await page.unrouteAll();
    await page.waitForTimeout(3000);
    await expect(button).toHaveAttribute('aria-label', '재생');
    await button.click();
    await expect(page.getByText('0:02', { exact: true })).toBeVisible();
  });

  test('재생을 누르자마자 블록을 눌러도 멈추지 않고 그 자리부터 나옴', async ({ page, request }) => {
    const user = await newUser(request, 'replay');
    const combo = await nightCombo(request, user);
    await loginApp(page, user);
    // 소리 파일이 늦게 오게 해서 "틀기 시작했지만 아직 소리가 안 나는" 순간을 만듦 (예전엔 이때 누르면 도로 멈췄음)
    await page.route('**/files/renders/**', async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.continue().catch(() => undefined);
    });
    await page.goto(`/player/${combo.id}`);
    await page.getByTestId('player-play').click();
    const art = await page.getByTestId('timeline-art').boundingBox();
    await page.mouse.click(art.x + 110, art.y + art.height - 90);
    await expect(page.getByTestId('player-play')).toHaveAttribute('aria-label', '일시정지');
    await page.waitForTimeout(1200);
    await expect(page.getByTestId('player-play')).toHaveAttribute('aria-label', '일시정지');
  });

  test('틀어 둔 조합을 고쳐서 저장하면 옛 소리가 아니라 새로 만든 소리를 틂', async ({ page, request }) => {
    const user = await newUser(request, 'replay');
    const admin = await adminToken(request);
    const block = await uploadApproved(request, user, admin, '고칠 때 넣을 블록');
    const combo = await nightCombo(request, user);
    await loginApp(page, user);
    await page.getByTestId(`hero-${combo.id}`).click();
    await expect(page.getByRole('button', { name: /^(멈춤|일시정지)$/ }).last()).toBeVisible();

    const files = [];
    page.on('request', (r) => { if (r.url().includes('/files/renders/')) files.push(r.url()); });
    await page.getByRole('button', { name: /^편집$/ }).click();
    await page.getByTestId(`tile-${block}`).click();
    await page.getByTestId('save').click();
    await page.waitForURL(/\/player\/\d+/);
    await expect(page.getByRole('button', { name: /^(멈춤|일시정지)$/ }).last()).toBeVisible({ timeout: 60_000 });
    const now = (await api(request, 'GET', `/playlists/${combo.id}/render`, user.token)).fileUrl.split('/').pop();
    await expect.poll(() => files.some((f) => f.includes(now))).toBe(true);
  });

  test('한 바퀴만 듣는 조합도 타이머를 고르면 반복하고, 듣던 조합을 지우면 소리도 사라짐', async ({ page, request }) => {
    const user = await newUser(request, 'replay');
    const combo = await nightCombo(request, user, { listenMinutes: 0 });
    await loginApp(page, user);
    await page.getByTestId(`hero-${combo.id}`).click();
    await expect(page.getByRole('button', { name: /^(멈춤|일시정지)$/ }).last()).toBeVisible();
    const loop = page.getByTestId('player-loop');
    await expect(loop).toHaveAttribute('aria-label', '반복 재생');
    await page.getByTestId('player-timer').click();
    await page.getByTestId('player-timer-60').click();
    await expect(loop).toHaveAttribute('aria-label', '반복 재생 켜짐');
    await page.getByTestId('player-timer-off').click();
    await expect(loop).toHaveAttribute('aria-label', '반복 재생');

    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /^편집$/ }).click();
    await page.getByText('이 조합 삭제').click();
    await page.waitForURL(/\/library$/);
    await expect(page.getByTestId('mini-player')).toHaveCount(0);
    expect((await api(request, 'GET', '/playlists?size=10', user.token)).content).toHaveLength(0);
  });
});
