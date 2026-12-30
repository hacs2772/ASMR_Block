// @ts-check
const { test, expect, APP, newUser, adminToken, api, uploadApproved, acceptDialogs } = require('./helpers');

/** 앱: 듣고 싶은 소리 요청판 · 블록 판매 탭에서 요청에 답하기 · 내 정보 친구 초대·찜한 블록 · 비슷한 소리 */
test.describe('앱 요청판·초대·찜', () => {
  test.use({ baseURL: APP, viewport: { width: 360, height: 800 } });

  test.beforeEach(async ({ request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
  });

  /** 웹 미리보기는 새로 고치면 로그인이 풀려서, 홈에서 로그인하고 화면 안에서만 움직임 */
  async function login(page, user) {
    acceptDialogs(page);
    await page.goto('/');
    await page.getByTestId('home-login').click();
    await page.getByPlaceholder('email@example.com').fill(user.email);
    await page.locator('input[type="password"]').fill(user.password);
    await page.getByTestId('submit').click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  }

  test('상점 아래 → 요청판에서 요청 올리기 → "녹음해서 올리기"로 블록 판매 탭에 "이 요청에 답해요"', async ({ page, request }) => {
    const user = await newUser(request, 'appask');
    const text = `앱 요청 비행기 안 소리 ${Date.now().toString(36).slice(-5)}`;
    await login(page, user);
    await page.locator('a[href="/explore"]').first().click();
    await page.getByTestId('shop-request-link').click();
    await page.waitForURL(/\/requests/);
    await page.getByTestId('request-input').fill(text);
    await page.getByTestId('request-group-place').click();
    await page.getByTestId('request-submit').click();
    await expect.poll(async () => (await api(request, 'GET', '/sound-requests?sort=latest&size=50', user.token))
      .content.some((r) => r.text === text && r.mine)).toBe(true);
    const req = (await api(request, 'GET', '/sound-requests?sort=latest&size=50', user.token)).content.find((r) => r.text === text);

    await page.getByTestId('requests-sort-latest').click();
    await expect(page.getByTestId(`request-${req.id}`)).toContainText(text);
    await expect(page.getByTestId(`request-vote-${req.id}`)).toContainText('1');
    await page.getByTestId(`request-record-${req.id}`).click();
    await page.waitForURL(/\/upload/);
    await expect(page.getByTestId('upload-answering')).toContainText(text);
    await page.getByTestId('upload-answering-cancel').click();
    await expect(page.getByTestId('upload-answering')).toHaveCount(0);
    await expect(page.getByTestId('wanted-sounds')).toBeVisible();
  });

  test('내 정보: 친구 초대 코드·환영 코인 안내, 크리에이터 페이지에서 찜하면 찜한 블록에, 비슷한 소리', async ({ page, request }) => {
    const admin = await adminToken(request);
    const creator = await newUser(request, 'appwc');
    const creatorId = (await api(request, 'GET', '/users/me', creator.token)).id;
    const paid = await uploadApproved(request, creator, admin, '앱 찜 블록', 15);
    const other = await uploadApproved(request, creator, admin, '앱 비슷한 블록');
    const viewer = await newUser(request, 'appwish');
    await api(request, 'PUT', `/me/wishlist/${paid}`, viewer.token);
    await login(page, viewer);

    await page.getByTestId('open-profile').filter({ visible: true }).first().click();
    // 웹 미리보기에서는 잘 시간 알림이 안 보임 (휴대폰만)
    await expect(page.getByTestId('bedtime')).toHaveCount(0);
    await page.getByTestId('open-invite').click();
    await expect(page.getByTestId('invite-code')).toHaveText(/^[A-Z2-9]{8}$/);
    await expect(page.getByTestId('welcome-hint')).toContainText('30');
    await page.goBack();
    await expect(page.getByTestId('open-wishlist')).toContainText('1');
    await page.getByTestId('open-wishlist').click();
    await expect(page.getByTestId('wishlist').getByTestId(`block-${paid}`)).toBeVisible();

    // 찜한 블록의 @닉네임 → 크리에이터 페이지 → 하트를 다시 누르면 빠짐
    await page.getByTestId('wishlist').getByTestId(`creator-link-${paid}`).click();
    await page.waitForURL(new RegExp(`/creator/${creatorId}`));
    await page.getByTestId(`wish-${paid}`).filter({ visible: true }).first().click();
    await expect.poll(async () => (await api(request, 'GET', '/me/wishlist', viewer.token)).length).toBe(0);
    await page.getByTestId(`wish-${other}`).filter({ visible: true }).first().click();
    await expect.poll(async () => (await api(request, 'GET', '/me/wishlist', viewer.token)).map((b) => b.id)).toEqual([other]);
  });
});
