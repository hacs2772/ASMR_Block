// @ts-check
const { test, expect, API, APP, newUser, adminToken, api, loginWeb } = require('./helpers');

/**
 * 업데이트·점검 안내: 서버 대답을 흉내 내서 (page.route) 다른 검사에 영향 없이 확인
 *  - 앱: 최소 버전보다 낮으면 업데이트 화면 · 최신 버전보다 낮으면 홈 띠(닫으면 그 버전은 안 나옴)
 *  - 점검 중(nginx 503 MAINTENANCE · Cloudflare 530): 웹·앱 띠 → 다시 되면 내려가고 로그인은 그대로
 *  - 관리자 페이지 "앱 버전" 탭
 */
const API_PATH = /\/api\/v1\//;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Accept-Language',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
};
const MAINTENANCE = { success: false, message: null, data: null, error: { code: 'MAINTENANCE', message: '잠깐 점검 중이에요. 곧 다시 열려요.' } };

/** 서버가 꺼진 척 (how: nginx 점검 대답 | Cloudflare가 PC에 못 닿음) */
async function serverDown(page, how = 'nginx') {
  await page.route(API_PATH, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (how === 'cloudflare') {
      return route.fulfill({ status: 530, headers: { ...CORS, 'Content-Type': 'text/html' }, body: '<html><body>Error 1033</body></html>' });
    }
    return route.fulfill({ status: 503, headers: CORS, contentType: 'application/json', body: JSON.stringify(MAINTENANCE) });
  });
}

/** 앱 버전 안내 대답 흉내 */
async function fakeRelease(page, minVersion, latestVersion) {
  await page.route(/\/api\/v1\/app\/version$/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const release = { minVersion, latestVersion, storeUrl: 'https://play.google.com/store/apps/details?id=com.asmrblock.app' };
    return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { android: release, ios: { ...release, storeUrl: null } } }) });
  });
}

/** "다시 해 보기"를 누름. 10초마다 저절로도 확인해서, 누르기 전에 띠가 먼저 내려갔으면 그대로 넘어감 */
async function retryServer(page) {
  await page.getByTestId('server-retry').click({ timeout: 5_000 }).catch(() => undefined);
}

test.describe('웹', () => {
  test('점검 중이면 띠 → 다시 해 보기로 다시 열렸어요, 로그인은 그대로', async ({ page, request }) => {
    const user = await newUser(request, 'maint');
    await loginWeb(page, user);

    await serverDown(page, 'cloudflare');
    await page.goto('/shop');
    await expect(page.getByTestId('server-maintenance')).toHaveText('잠깐 점검 중이에요. 곧 다시 열려요');
    // 점검 중에 토큰이 지워지거나 로그인 화면으로 가지 않음
    expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeTruthy();
    expect(new URL(page.url()).pathname).toBe('/shop');

    await page.unroute(API_PATH);
    await retryServer(page);
    await expect(page.getByTestId('server-back')).toBeVisible();
    await expect(page.getByTestId('server-banner')).toHaveCount(0);
    await page.getByTestId('server-reload').click();
    await expect(page.getByTestId('server-back')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeTruthy();
  });

  test('관리자 "앱 버전" 탭: 잘못된 값은 막히고, 저장하면 앱이 받는 값이 바뀜', async ({ page, request }) => {
    const admin = await adminToken(request);
    await loginWeb(page, { email: 'admin@asmrblock.com', password: 'password123' });
    await page.goto('/admin');
    await page.getByTestId('admin-tab-app').click();
    const android = page.getByTestId('app-version-android');
    await expect(android).toBeVisible();
    await expect(page.getByTestId('app-version-ios')).toContainText('비어 있으면 웹사이트를 열어요');

    await page.getByTestId('app-version-android-min').fill('2.0');
    await page.getByTestId('app-version-android-latest').fill('1.0');
    await page.getByTestId('app-version-android-save').click();
    await expect(page.getByText('최소 버전은 최신 버전보다 높을 수 없어요.')).toBeVisible();

    try {
      await page.getByTestId('app-version-android-min').fill('0.0.0');
      await page.getByTestId('app-version-android-latest').fill('0.0.1');
      await page.getByTestId('app-version-android-save').click();
      await expect(page.getByText('안드로이드 앱 버전 안내를 바꿨어요.')).toBeVisible();
      await expect(page.getByTestId('app-version-android-save')).toBeDisabled();
      const info = await api(request, 'GET', '/app/version');
      expect(info.android).toMatchObject({ minVersion: '0.0.0', latestVersion: '0.0.1' });
    } finally {
      await api(request, 'PUT', '/admin/app-version/android', admin,
        { minVersion: '0.0.0', latestVersion: '0.0.0', storeUrl: 'https://play.google.com/store/apps/details?id=com.asmrblock.app' });
    }
  });
});

test.describe('앱', () => {
  test.use({ baseURL: APP, viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ request }) => {
    const up = await request.get(APP).then((r) => r.ok()).catch(() => false);
    test.skip(!up, `앱 미리보기가 꺼져 있어요 (${APP})`);
  });

  test('최소 버전보다 낮은 앱은 업데이트 화면만 (스토어로)', async ({ page }) => {
    await fakeRelease(page, '99.0.0', '99.0.0');
    await page.goto('/');
    const gate = page.getByTestId('update-required');
    await expect(gate).toBeVisible();
    await expect(gate).toContainText('새 버전이 나왔어요');
    await expect(gate).toContainText('99.0.0 이상 필요');
    await expect(page.getByTestId('update-store')).toBeVisible();
    await expect(page.getByTestId('home-login')).toHaveCount(0);
  });

  test('최신 버전보다 낮으면 홈에 띠, 닫으면 그 버전은 다시 안 나오고 더 새 버전이면 다시', async ({ page }) => {
    await fakeRelease(page, '0.0.0', '99.0.0');
    await page.goto('/');
    await expect(page.getByTestId('update-available')).toContainText('99.0.0');
    await expect(page.getByTestId('update-required')).toHaveCount(0);
    await page.getByTestId('update-available-dismiss').click();
    await expect(page.getByTestId('update-available')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('home-login')).toBeVisible();
    await expect(page.getByTestId('update-available')).toHaveCount(0);

    await page.unroute(/\/api\/v1\/app\/version$/);
    await fakeRelease(page, '0.0.0', '99.1.0');
    await page.reload();
    await expect(page.getByTestId('update-available')).toContainText('99.1.0');
  });

  test('앱을 켤 때 점검 중이어도 로그인이 풀리지 않고, 다시 되면 띠가 내려감', async ({ page, request }) => {
    const user = await newUser(request, 'amaint');
    await api(request, 'POST', '/me/blocks/1', user.token);
    await api(request, 'POST', '/playlists', user.token, { title: '점검 전에 만든 조합', isPublic: false, main: { items: [{ blockId: 1, repeat: 2 }] } });
    const login = await request.post(`${API}/auth/login`, { data: { email: user.email, password: user.password } });
    const tokens = (await login.json()).data;
    await page.addInitScript(([access, refresh]) => {
      localStorage.setItem('asmr.accessToken', access);
      localStorage.setItem('asmr.refreshToken', refresh);
    }, [tokens.accessToken, tokens.refreshToken]);

    await serverDown(page);
    await page.goto('/');
    await expect(page.getByTestId('server-maintenance')).toBeVisible();
    // 로그인 버튼이 아니라 로그인한 홈 (내 정보는 아직 못 받음). 조합을 못 받은 것뿐이라 "첫 조합 고르기"로 바뀌지 않음
    await expect(page.getByTestId('home-login')).toHaveCount(0);
    await expect(page.getByTestId('home-offline')).toBeVisible();

    await page.unroute(API_PATH);
    await retryServer(page);
    await expect(page.getByTestId('server-banner')).toHaveCount(0);
    // 다시 되면 내 조합이 돌아오고, 내 정보도 받아서 닉네임이 보임
    await expect(page.getByText('점검 전에 만든 조합').filter({ visible: true }).first()).toBeVisible();
    await page.getByTestId('open-profile').first().click();
    await expect(page.getByTestId('open-nickname')).toContainText(user.nickname);
    expect(await page.evaluate(() => localStorage.getItem('asmr.accessToken'))).toBeTruthy();
  });
});
