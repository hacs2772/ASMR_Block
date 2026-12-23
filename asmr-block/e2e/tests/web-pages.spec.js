// @ts-check
const { test, expect, API, expectNoSideScroll } = require('./helpers');

const PAGES = [
  ['/', 'ASMR'],
  ['/shop', '블록 상점'],
  ['/combos', '추천 조합'],
  ['/sell', 'ASMR 블록 판매'],
  ['/sell/guide', '녹음 가이드'],
  ['/guide', '팅글이 뭐예요?'],
  ['/tingle-test', '팅글 찾기'],
  ['/requests', '듣고 싶은 소리'],
  ['/privacy', '개인정보'],
  ['/terms', '이용약관'],
  ['/delete-account', '계정 삭제'],
];

for (const [path, text] of PAGES) {
  test(`화면 ${path}: 열리고, 휴대폰에서 옆으로 넘치지 않음`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // 보안 머리말(Content-Security-Policy)이 화면의 무언가를 막으면 콘솔에 남음 → 하나도 없어야 함
    page.on('console', (m) => { if (/Content.Security.Policy/i.test(m.text())) errors.push(m.text()); });
    const res = await page.goto(path);
    expect(res?.headers()['content-security-policy'] ?? '').toContain("script-src 'self'");
    await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
    await expectNoSideScroll(page);
    expect(errors).toEqual([]);
  });
}

test('공유 링크(/s/…): 공개 조합은 카톡 미리보기 태그 + 카드 그림', async ({ request }) => {
  const server = API.replace(/\/api\/v1\/?$/, '');
  const combos = await (await request.get(`${API}/playlists/public?size=1`)).json();
  const id = combos.data.content[0].id;
  const html = await (await request.get(`${server}/s/${id}`)).text();
  expect(html).toContain('og:title');
  expect(html).toContain(`/listen/${id}`);
  const card = await request.get(`${server}/s/${id}/card.jpg`);
  expect(card.headers()['content-type']).toBe('image/jpeg');
});

test('휴대폰 첫 화면에서 홈 화면에 추가 띠를 의견 보내기 버튼이 가리지 않음', async ({ page }) => {
  // 검사 도우미가 "본 것"으로 적어 둔 띠를 다시 보이게 한 뒤, 새로 고치지 않고 홈으로
  await page.goto('/shop');
  await page.evaluate(() => localStorage.removeItem('installBannerHidden'));
  await page.locator('header a[href="/"]').first().click();
  await page.getByTestId('install-banner').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('feedback-fab')).toHaveCount(0);
  await page.getByTestId('install-banner').getByRole('button').last().click();
  await expect(page.getByTestId('install-banner')).toHaveCount(0);
  await expect(page.getByTestId('feedback-fab')).toBeVisible();
});

test('휴대폰에서 바닥글 맨 아래 언어 고르기를 의견 보내기 버튼이 가리지 않음', async ({ page }) => {
  await page.goto('/combos');
  await expect(page.getByTestId('feedback-fab')).toBeVisible();
  await page.locator('footer').getByTestId('lang-en').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('feedback-fab')).toHaveCount(0);
  await page.locator('footer').getByTestId('lang-en').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
