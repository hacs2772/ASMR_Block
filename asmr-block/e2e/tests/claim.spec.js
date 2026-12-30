// @ts-check
const { test, expect, API, APP, api, expectNoSideScroll } = require('./helpers');

/** 베타 손님 → 내 계정: 이메일만 정하면 쌓은 조합이 그대로, 베타가 끝나 버튼이 꺼져도 쓰던 손님 계정으로 들어갈 수 있음 */

const newEmail = () => `claim-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}@e2e.asmrblock.com`;
const PASSWORD = 'password123';

/** 손님 계정을 만들고 조합 하나 */
async function guestWithCombo(request) {
  const res = await request.post(`${API}/auth/beta-login`);
  expect(res.ok(), await res.text()).toBeTruthy();
  const guest = (await res.json()).data;
  await api(request, 'POST', '/me/blocks/1', guest.accessToken);
  await api(request, 'POST', '/playlists', guest.accessToken, { title: '손님이 쌓은 조합', isPublic: false, main: { items: [{ blockId: 1, repeat: 1 }] } });
  return guest;
}
const save = (page, key, guest) => page.addInitScript(([k, v]) => {
  if (!sessionStorage.getItem('put')) { localStorage.setItem(k, v); sessionStorage.setItem('put', '1'); }
}, [key, JSON.stringify({ email: guest.email, password: guest.password })]);
/** 정식 출시: "베타로 바로 시작"이 꺼짐 */
const betaClosed = (page) => page.route('**/api/v1/auth/beta', (route) => route.fulfill({ json: { success: true, message: null, data: { quickLogin: false } } }));

test('웹: 손님이 내 조합에서 안내를 보고 이메일을 정함 → 로그아웃하고 그 이메일로 들어와도 조합이 그대로', async ({ page, request }) => {
  await save(page, 'betaGuest', await guestWithCombo(request));
  const email = newEmail();
  await page.goto('/login');
  await page.getByTestId('beta-login').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.goto('/me/combos');
  await expect(page.getByText('손님이 쌓은 조합').first()).toBeVisible();
  await page.getByTestId('claim-nudge').getByRole('link').click();

  await expect(page.getByText('베타 손님 계정', { exact: true })).toBeVisible();
  await page.getByTestId('claim-email').fill(email);
  await page.getByTestId('claim-password').fill(PASSWORD);
  await page.getByTestId('claim-confirm').fill('password124');
  await page.getByTestId('claim-submit').click();
  await expect(page.getByTestId('claim').getByRole('alert')).toContainText('서로 달라요');
  await expectNoSideScroll(page);
  await page.getByTestId('claim-confirm').fill(PASSWORD);
  await page.getByTestId('claim-submit').click();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByTestId('claim')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('betaGuest'))).toBeNull();

  await page.getByRole('button', { name: '로그아웃' }).click();
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(PASSWORD);
  await page.getByTestId('login-submit').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.goto('/me/combos');
  await expect(page.getByText('손님이 쌓은 조합').first()).toBeVisible();
  await expect(page.getByTestId('claim-nudge')).toHaveCount(0);
});

test('웹: 베타가 끝나면 새 사람에게는 버튼이 없고, 이 브라우저의 손님은 쓰던 계정으로 들어감', async ({ page, request }) => {
  await betaClosed(page);
  await page.goto('/login');
  await expect(page.getByTestId('login-email')).toBeVisible();
  await expect(page.getByTestId('beta-login')).toHaveCount(0);

  const guest = await guestWithCombo(request);
  await page.evaluate((v) => localStorage.setItem('betaGuest', v), JSON.stringify({ email: guest.email, password: guest.password }));
  await page.reload();
  await expect(page.getByTestId('beta-login')).toContainText('베타 때 쓰던 계정');
  await page.getByTestId('beta-login').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.goto('/me/combos');
  await expect(page.getByText('손님이 쌓은 조합').first()).toBeVisible();
});

test.describe('앱', () => {
  test.use({ baseURL: APP, viewport: { width: 390, height: 844 } });

  test('앱: 베타가 끝나도 쓰던 손님 계정으로 들어가고, 내 정보에서 이메일을 정함', async ({ page, request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
    await save(page, 'asmr.betaGuest', await guestWithCombo(request));
    await betaClosed(page);
    const email = newEmail();
    await page.goto(APP);
    const resume = page.getByTestId('beta-login').filter({ visible: true }).first();
    await expect(resume).toContainText('베타 때 쓰던 계정');
    await resume.click();
    await expect(page.getByText('손님이 쌓은 조합').filter({ visible: true }).first()).toBeVisible();

    await page.getByTestId('open-profile').filter({ visible: true }).first().click();
    await page.getByTestId('claim-open').click();
    await page.getByTestId('claim-email').fill(email);
    await page.getByTestId('claim-password').fill(PASSWORD);
    await page.getByTestId('claim-confirm').fill(PASSWORD);
    page.on('dialog', (d) => d.accept());
    await page.getByTestId('claim-submit').click();
    await expect(page.getByText(email).filter({ visible: true })).toBeVisible();
    await expect(page.getByTestId('claim')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('asmr.betaGuest'))).toBeNull();
  });
});
