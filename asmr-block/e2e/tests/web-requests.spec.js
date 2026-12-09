// @ts-check
const { test, expect, newUser, adminToken, api, loginWeb, expectNoSideScroll, uploadApproved, TONE } = require('./helpers');

/** 듣고 싶은 소리 요청판 (V23) · 친구 초대 + 환영 코인 (V24) · 블록 찜·비슷한 소리 (V25) — 웹 */

const meId = async (request, user) => (await api(request, 'GET', '/users/me', user.token)).id;

test('요청 올리기 → 다른 사람 "나도" → 크리에이터가 그 요청에 답해 올리고 승인 → 요청한 사람에게 알림·답한 블록', async ({ page, request }) => {
  const asker = await newUser(request, 'ask');
  const text = `텐트 안 새벽 빗소리 ${Date.now().toString(36).slice(-5)}`;

  // 1) 요청판에서 한 줄 + 트리거 묶음 고르고 올리기
  await loginWeb(page, asker);
  await page.goto('/requests');
  await expect(page.getByTestId('requests-page')).toBeVisible();
  await page.getByTestId('request-input').fill(text);
  await page.getByTestId('request-group-rain').click();
  await page.getByTestId('request-submit').click();
  await page.getByTestId('requests-sort-latest').click();
  const card = page.locator('[data-testid^="request-"]').filter({ hasText: text }).first();
  await expect(card).toBeVisible();
  await expectNoSideScroll(page);
  const list = await api(request, 'GET', '/sound-requests?sort=latest&size=50', asker.token);
  const req = list.content.find((r) => r.text === text);
  expect(req.mine).toBe(true);

  // 2) 다른 사람이 "나도" (화면에서)
  const fan = await newUser(request, 'metoo');
  await page.evaluate(() => { localStorage.removeItem('accessToken'); localStorage.removeItem('refreshToken'); });
  await loginWeb(page, fan);
  await page.goto('/requests');
  await page.getByTestId('requests-sort-latest').click();
  await page.getByTestId(`request-vote-${req.id}`).click();
  await expect(page.getByTestId(`request-vote-${req.id}`)).toContainText('2');
  expect((await api(request, 'GET', `/sound-requests/${req.id}`, fan.token)).voted).toBe(true);

  // 3) 크리에이터: "녹음해서 올리기" → 판매 화면에 "이 요청에 답해요" → 올리기
  const creator = await newUser(request, 'answer');
  await page.evaluate(() => { localStorage.removeItem('accessToken'); localStorage.removeItem('refreshToken'); });
  await loginWeb(page, creator);
  await page.goto('/requests');
  await page.getByTestId('requests-sort-latest').click();
  await page.getByTestId(`request-record-${req.id}`).click();
  await expect(page.getByTestId('sell-answering')).toContainText(text);
  await page.getByTestId('sell-file').setInputFiles(TONE);
  await expect(page.getByTestId('trimmer')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('sell-title').fill('요청 답 빗소리');
  await page.getByTestId('sell-group-rain').click();
  await page.locator('[data-testid^="sell-sub-rain."]').first().click();
  await page.getByTestId('sell-agree').check();
  await page.getByTestId('sell-submit').click();
  const row = page.locator('[data-testid^="my-upload-"]').filter({ hasText: '요청 답 빗소리' });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('sell-answering')).toHaveCount(0);
  const blockId = Number((await row.getAttribute('data-testid')).replace('my-upload-', ''));

  // 4) 승인되면 요청한 사람·"나도"한 사람에게 알림, 요청판에 답한 블록
  await api(request, 'PATCH', `/admin/blocks/${blockId}/status`, await adminToken(request), { status: 'APPROVED' });
  for (const u of [asker, fan]) {
    const notes = await api(request, 'GET', '/me/notifications', u.token);
    expect(notes.content.some((n) => n.type === 'REQUEST_ANSWERED' && n.title === '요청 답 빗소리')).toBe(true);
  }
  await page.goto('/requests');
  await page.getByTestId('requests-sort-answered').click();
  await expect(page.getByTestId(`request-answers-${req.id}`)).toContainText('요청 답 빗소리');
});

test('초대 링크로 들어와 가입하면 코드가 저절로 들어가고, 첫 조합을 만들면 두 사람 모두 코인', async ({ page, request }) => {
  const inviter = await newUser(request, 'inviter');
  await loginWeb(page, inviter);
  await page.goto('/profile');
  const code = (await page.getByTestId('invite-code').textContent() || '').trim();
  expect(code).toMatch(/^[A-Z2-9]{8}$/);
  await expect(page.getByTestId('welcome-hint')).toContainText('30');
  await expectNoSideScroll(page);

  // 친구: 로그아웃 상태로 초대 링크 → 초대 화면 → 로그인하면 코드가 저절로 들어감
  const friend = await newUser(request, 'friend');
  await page.evaluate(() => { ['accessToken', 'refreshToken', 'auth-storage'].forEach((k) => localStorage.removeItem(k)); });
  await page.goto(`/i/${code}`);
  await expect(page.getByTestId('invite-page')).toContainText(inviter.nickname);
  await loginWeb(page, friend);
  await expect.poll(async () => (await api(request, 'GET', '/me/invite', friend.token)).invitedBy?.nickname).toBe(inviter.nickname);

  // 친구가 첫 조합 → 친구 = 환영 30 + 초대 30, 초대한 사람 = 30
  await api(request, 'POST', '/me/blocks/1', friend.token);
  await api(request, 'POST', '/playlists', friend.token, { title: '초대 검사 조합', main: { items: [{ blockId: 1 }] } });
  expect((await api(request, 'GET', '/me/wallet', friend.token)).bonus).toBe(60);
  expect((await api(request, 'GET', '/me/wallet', inviter.token)).bonus).toBe(30);
  await page.goto('/profile');
  await expect(page.getByTestId('invited-by')).toContainText(inviter.nickname);
  await expect(page.getByTestId('coin-tx-INVITE')).toBeVisible();
  await expect(page.getByTestId('coin-tx-WELCOME')).toBeVisible();
});

test('블록 찜하기 → 내 정보 찜한 블록, 공유받은 블록 아래 비슷한 소리', async ({ page, request }) => {
  const admin = await adminToken(request);
  const creator = await newUser(request, 'wishc');
  const creatorId = await meId(request, creator);
  // 비슷한 소리는 많이 들은 블록이 먼저라, 다른 검사가 쓰지 않는 소분류(마지막 묶음의 마지막)에 올림
  const groups = await api(request, 'GET', '/categories');
  const quiet = groups[groups.length - 1].children.at(-1).id;
  const paid = await uploadApproved(request, creator, admin, '찜 검사 블록', 20, quiet);
  const other = await uploadApproved(request, creator, admin, '비슷한 검사 블록', undefined, quiet);
  const viewer = await newUser(request, 'wisher');

  await loginWeb(page, viewer);
  await page.goto(`/creator/${creatorId}?block=${paid}`);
  await expect(page.getByTestId('similar-blocks').getByTestId(`block-${other}`)).toBeVisible();
  await page.getByTestId('pinned-block').getByTestId(`wish-${paid}`).click();
  await expect(page.getByTestId('pinned-block').getByTestId(`wish-${paid}`)).toHaveAttribute('aria-pressed', 'true');
  await expectNoSideScroll(page);

  await page.goto('/profile');
  await expect(page.getByTestId('wishlist').getByTestId(`block-${paid}`)).toBeVisible();
  expect((await api(request, 'GET', '/me/wishlist', viewer.token)).map((b) => b.id)).toEqual([paid]);
});
