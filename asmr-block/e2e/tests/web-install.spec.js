// @ts-check
const { test, expect, newUser, loginWeb, expectNoSideScroll } = require('./helpers');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
test.use({ viewport: { width: 390, height: 664 }, userAgent: IPHONE });

test('아이폰: 메뉴에서 홈 화면에 설치하는 법, 로그인한 사람에게는 다시 로그인 안내', async ({ page, request }) => {
  await page.goto('/shop');
  await page.getByTestId('menu-toggle').click();
  await page.getByTestId('menu-install').click();
  const modal = page.getByTestId('install-modal');
  await expect(modal.getByTestId('install-ios')).toContainText('공유 버튼');
  await expect(modal.getByTestId('install-account')).toHaveCount(0);
  await expectNoSideScroll(page);

  await loginWeb(page, await newUser(request, 'phone'));
  await page.goto('/shop');
  await page.getByTestId('menu-toggle').click();
  await page.getByTestId('menu-install').click();
  await expect(modal.getByTestId('install-account')).toContainText('다시 로그인');
});

test('아이폰 홈 화면에 필요한 것: 아이콘과 첫 화면 그림이 진짜로 있음', async ({ page, request }) => {
  await page.goto('/');
  const links = await page.locator('link[rel="apple-touch-startup-image"], link[rel="apple-touch-icon"]').evaluateAll((all) => all.map((l) => /** @type {HTMLLinkElement} */ (l).href));
  expect(links.length).toBeGreaterThan(10);
  for (const url of links) expect((await request.get(url)).headers()['content-type']).toBe('image/png');
});

test.describe('카톡 안에서 열었을 때', () => {
  test.use({ userAgent: `${IPHONE} KAKAOTALK/25.1.0` });
  test('사파리로 열라고 하고 주소를 복사해 줌', async ({ page }) => {
    await page.goto('/shop');
    await page.getByTestId('menu-toggle').click();
    await page.getByTestId('menu-install').click();
    await expect(page.getByTestId('install-copy')).toBeVisible();
    await expect(page.getByTestId('install-ios')).toHaveCount(0);
  });
});
