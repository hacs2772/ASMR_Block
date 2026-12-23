// @ts-check
const { test, expect, APP, newUser, api, loginApp, loginWeb } = require('./helpers');

/** 한 휴대폰·한 브라우저를 둘이 쓸 때: 로그아웃한 화면과 다음 사람의 화면에 앞사람의 조합·코인이 남아 보이지 않음 */
const FIRST = '첫째 사람의 밤';

/** 조합이 하나 있는 사람 (첫 조합이라 환영 코인도 받음) */
async function withCombo(request) {
  const user = await newUser(request, 'first');
  await api(request, 'POST', '/me/blocks/1', user.token);
  await api(request, 'POST', '/playlists', user.token, { title: FIRST, isPublic: false, main: { items: [{ blockId: 1, repeat: 2 }] } });
  const { balance } = await api(request, 'GET', '/me/wallet', user.token);
  return { user, coins: balance };
}

test('웹: 로그아웃하고 다른 사람이 로그인', async ({ page, request }) => {
  const { user } = await withCombo(request);
  const next = await newUser(request, 'next');
  await loginWeb(page, user);
  await page.goto('/');
  await expect(page.getByTestId('home-mine')).toContainText(FIRST);
  await page.getByTestId('user-menu').click();
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page.getByTestId('user-menu')).toHaveCount(0);
  await expect(page.getByText(FIRST)).toHaveCount(0);

  await page.getByTestId('header-start').click();
  await page.getByTestId('login-email').fill(next.email);
  await page.getByTestId('login-password').fill(next.password);
  await page.getByTestId('login-password').press('Enter');
  await expect(page.getByTestId('user-menu')).toContainText(next.nickname);
  await expect(page.getByText(FIRST)).toHaveCount(0);
});

test.describe('앱', () => {
  test.use({ baseURL: APP, viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
  });

  test('앱: 로그아웃하고 다른 사람이 로그인', async ({ page, request }) => {
    const { user, coins } = await withCombo(request);
    const next = await newUser(request, 'next');
    const profile = page.getByTestId('open-profile').filter({ visible: true }).first();
    await loginApp(page, user);
    await expect(page.getByText(FIRST).filter({ visible: true }).first()).toBeVisible();
    await profile.click();
    await expect(page.getByTestId('wallet-balance')).toHaveText(`${coins}코인`);

    await page.getByTestId('logout').click();
    await expect(page.getByTestId('wallet-balance')).toHaveCount(0);
    await page.goBack();
    await expect(page.getByTestId('home-login')).toBeVisible();
    await expect(page.getByText(FIRST)).toHaveCount(0);

    // 새로 고치지 않고 바로 다음 사람이
    await loginApp(page, next);
    await expect(page.getByTestId('tonight')).toBeVisible();
    await expect(page.getByText(FIRST)).toHaveCount(0);
    await profile.click();
    await expect(page.getByTestId('wallet-balance')).toHaveText('0코인');
  });
});
