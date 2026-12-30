// @ts-check
const { test, expect, newUser, adminToken, api, loginWeb, expectNoSideScroll, TONE } = require('./helpers');

test('블록 판매 → 관리자 승인 → 알림(승인·담김), 알림 끄기', async ({ page, request }) => {
  const creator = await newUser(request, 'maker');
  await loginWeb(page, creator);

  // 1) 녹음 가이드 바로가기 + 소리 올리기 (파형 보고 구간 고르기)
  await page.goto('/sell');
  await expect(page.getByTestId('sell-recording-guide')).toBeVisible();
  await page.getByTestId('sell-file').setInputFiles(TONE);
  await expect(page.getByTestId('trimmer')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('sell-title').fill('자동 검사 탭핑');
  await page.getByTestId('sell-group-tap').click();
  await page.getByTestId('sell-sub-tap.tapping').click();
  await page.getByTestId('sell-agree').check();
  await page.getByTestId('sell-submit').click();
  const row = page.locator('[data-testid^="my-upload-"]').filter({ hasText: '자동 검사 탭핑' });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expectNoSideScroll(page);
  const blockId = Number((await row.getAttribute('data-testid')).replace('my-upload-', ''));

  // 방금 올린 블록이 화면에 보이고(0뿐인 통계보다 먼저), 검수 중에도 들어 볼 수 있음
  await expect(row).toBeInViewport();
  await expect(page.getByTestId('earnings')).toHaveCount(0);
  await page.getByTestId(`listen-${blockId}`).click();
  await expect(page.getByTestId(`listen-${blockId}`)).toHaveText('멈추기');
  await page.getByTestId(`listen-${blockId}`).click();

  // 2) 관리자가 승인 → 종에 숫자, 누르면 "승인" 소식
  const admin = await adminToken(request);
  await api(request, 'PATCH', `/admin/blocks/${blockId}/status`, admin, { status: 'APPROVED' });
  await page.reload();
  await expect(page.getByTestId('notif-count')).toHaveText('1');
  await page.getByTestId('notif-bell').click();
  const panel = page.getByTestId('notif-panel');
  await expect(panel.getByText('자동 검사 탭핑’ 블록이 승인돼서')).toBeVisible();
  await expectNoSideScroll(page);
  await panel.getByText('자동 검사 탭핑’ 블록이 승인돼서').click();
  await page.waitForURL(new RegExp(`/creator/\\d+\\?block=${blockId}`));
  await expect(page.getByTestId('pinned-block')).toBeVisible();
  await expect(page.getByTestId('notif-count')).toHaveCount(0);

  // 3) 다른 사람이 담으면 담김 소식
  const fan = await newUser(request, 'fan');
  await api(request, 'POST', `/me/blocks/${blockId}`, fan.token);
  await page.reload();
  await expect(page.getByTestId('notif-count')).toHaveText('1');
  await page.getByTestId('notif-bell').click();
  await expect(panel.getByText(`@${fan.nickname}님이`)).toBeVisible();

  // 4) 담김 소식 끄기 → 또 담아도 알림 없음
  await page.getByTestId('notif-toggle-collect').click();
  await expect(page.getByTestId('notif-toggle-collect')).toHaveAttribute('aria-checked', 'false');
  const fan2 = await newUser(request, 'fan');
  await api(request, 'POST', `/me/blocks/${blockId}`, fan2.token);
  const summary = await api(request, 'GET', '/me/notifications/summary', creator.token);
  expect(summary.unread).toBe(0);
  expect(summary.settings).toEqual({ review: true, collect: false, request: true, follow: true });
});

/** 탭핑 40초 + 시작할 때 녹음 버튼 "달칵" (모노 wav) */
function recordingWithClick() {
  const rate = 8000;
  const n = rate * 40;
  const buffer = Buffer.alloc(44 + n * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + n * 2, 4); buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) {
    const t = i / rate;
    const tap = 0.05 * Math.exp(-60 * (t % 0.37)) * Math.sin(2 * Math.PI * 1200 * t);
    const click = t >= 0.6 && t < 0.7 ? 0.9 * Math.exp(-60 * (t - 0.6)) * Math.sin(2 * Math.PI * 300 * t) : 0;
    buffer.writeInt16LE(Math.round((tap + click) * 32000), 44 + i * 2);
  }
  return buffer;
}

test('휴대폰 녹음: 녹음 버튼 소리는 미리 빼 두고, 저절로 붙은 파일 이름은 블록 이름으로 쓰지 않음', async ({ page, request }) => {
  await loginWeb(page, await newUser(request, 'maker'));
  await page.goto('/sell');
  await page.getByTestId('sell-file').setInputFiles({ name: '새로운 녹음 3.wav', mimeType: 'audio/wav', buffer: recordingWithClick() });
  await expect(page.getByTestId('trim-clicks')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('trim-start')).toHaveText('0:01.0');
  await expect(page.getByTestId('trim-end')).toHaveText('0:40.0');
  await expect(page.getByTestId('sell-title')).toHaveValue('');
  // 의견 버튼이 손잡이를 덮지 않음
  await expect(page.getByTestId('trimmer')).toBeInViewport();
  await expect(page.getByTestId('feedback-fab')).toHaveCount(0);
});
