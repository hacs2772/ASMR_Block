import {
  isMaintenanceResponse, markServerOk, reportServerTrouble, resetServerStatusForTests, retryServerNow,
  BACK_SHOW_MS, SERVER_POLL_MS, useServerStatus,
} from './serverStatus';

const response = (status, body) => Promise.resolve({
  ok: status < 400, status, json: () => (body === null ? Promise.reject(new SyntaxError('html')) : Promise.resolve(body)),
});
const flush = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };

describe('점검 중인지 알아보기 (앱 lib/serverStatus.ts와 같은 규칙)', () => {
  it('nginx 점검 대답 · Cloudflare 오류 · 우리 대답이 아닌 게이트웨이 오류 = 점검', () => {
    expect(isMaintenanceResponse(503, { success: false, error: { code: 'MAINTENANCE' } })).toBe(true);
    expect(isMaintenanceResponse(530, null)).toBe(true);
    expect(isMaintenanceResponse(502, '<html>')).toBe(true);
    expect(isMaintenanceResponse(504, null)).toBe(true);
  });

  it('백엔드가 직접 준 502(스토어에 못 닿음)·보통 오류는 점검이 아님', () => {
    expect(isMaintenanceResponse(502, { success: false, error: { code: 'STORE_UNAVAILABLE' } })).toBe(false);
    expect(isMaintenanceResponse(500, null)).toBe(false);
    expect(isMaintenanceResponse(401, { success: false })).toBe(false);
  });
});

describe('점검 중 띠', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetServerStatusForTests();
    global.fetch = jest.fn();
  });
  afterEach(() => {
    resetServerStatusForTests();
    jest.useRealTimers();
  });

  it('잠깐 한 번 실패한 건 다시 확인해 보고 되면 띠를 안 띄움', async () => {
    global.fetch.mockImplementation(() => response(200, { success: true }));
    reportServerTrouble();
    await flush();
    expect(global.fetch).toHaveBeenCalledWith(expect.stringMatching(/\/app\/version$/), expect.anything());
    expect(useServerStatus.getState()).toMatchObject({ trouble: null, back: false });
  });

  it('정말 안 되면 띠 → 10초마다 확인 → 다시 되면 "다시 열렸어요"를 잠깐 보여 주고 내림', async () => {
    global.fetch.mockImplementation(() => response(530, null));
    reportServerTrouble();
    await flush();
    expect(useServerStatus.getState().trouble).toBe('maintenance');
    reportServerTrouble();
    await flush();
    expect(global.fetch).toHaveBeenCalledTimes(1);

    global.fetch.mockImplementation(() => response(200, { success: true }));
    jest.advanceTimersByTime(SERVER_POLL_MS);
    await flush();
    expect(useServerStatus.getState()).toMatchObject({ trouble: null, back: true });
    jest.advanceTimersByTime(BACK_SHOW_MS);
    expect(useServerStatus.getState().back).toBe(false);
    jest.advanceTimersByTime(SERVER_POLL_MS * 2);
    await flush();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('인터넷이 끊기면 offline, 다시 해 보기는 바로 확인, 다른 요청이 되면 바로 내림', async () => {
    global.fetch.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));
    reportServerTrouble();
    await flush();
    expect(useServerStatus.getState().trouble).toBe('offline');
    await retryServerNow();
    expect(global.fetch).toHaveBeenCalledTimes(2);
    markServerOk();
    expect(useServerStatus.getState()).toMatchObject({ trouble: null, back: true });
  });
});
