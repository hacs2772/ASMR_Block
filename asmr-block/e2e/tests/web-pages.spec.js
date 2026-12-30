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

test('휴대폰: 아래 탭으로 옮겨 다니고, 떠 있는 것이 글자를 가리지 않음', async ({ page }) => {
  // 앱과 같은 다섯 칸. 고른 탭에 불빛, 쌓는 화면에서는 안 보임
  await page.goto('/');
  const tabs = page.getByTestId('tab-bar');
  await expect(tabs.getByRole('link')).toHaveText(['홈', '상점', '추천', '만들기', '판매']);
  await page.getByTestId('tab-combos').click();
  await page.waitForURL('**/combos');
  await expect(page.getByTestId('tab-combos')).toHaveAttribute('aria-current', 'page');
  await page.getByTestId('tab-edit').click();
  await page.waitForURL('**/create');
  await expect(tabs).toHaveCount(0);

  // 떠 있는 의견 버튼은 휴대폰에 없고, 바닥글 맨 아래(언어 고르기)는 아래 탭 위에 보임
  await page.goto('/combos');
  await expect(page.getByTestId('feedback-fab')).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const lang = page.locator('footer').getByTestId('lang-en');
  const [low, bar] = await Promise.all([lang.boundingBox(), tabs.boundingBox()]);
  expect((low?.y ?? 0) + (low?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
  await lang.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('휴대폰: 메뉴에서 의견 보내기, 창은 손잡이를 끌어내려 닫음', async ({ page }) => {
  await page.goto('/combos');
  await page.getByTestId('menu-toggle').click();
  await page.getByTestId('menu-feedback').click();
  const box = page.getByTestId('feedback-modal');
  await expect(box).toBeVisible();
  await page.waitForTimeout(500); // 올라오는 동안에는 자리가 바뀜
  const at = await box.boundingBox();
  if (!at) throw new Error('창이 없음');
  const x = at.x + at.width / 2;
  await page.mouse.move(x, at.y + 12);
  await page.mouse.down();
  await page.mouse.move(x, at.y + 50, { steps: 4 });
  await page.mouse.up();
  await expect(box).toBeVisible(); // 조금만 끌면 제자리로
  await page.mouse.move(x, at.y + 12);
  await page.mouse.down();
  await page.mouse.move(x, at.y + 180, { steps: 6 });
  await page.mouse.up();
  await expect(box).toHaveCount(0);
});
