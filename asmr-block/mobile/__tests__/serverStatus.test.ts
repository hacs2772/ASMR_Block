import {
  __resetServerStatusForTests, isMaintenanceResponse, markServerOk, onServerRecovered, reportServerTrouble,
  retryServerNow, SERVER_POLL_MS, useServerStatus,
} from '@/lib/serverStatus';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test/api/v1' }));

const response = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => (body === null ? Promise.reject(new SyntaxError('html')) : Promise.resolve(body)) } as Response);
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

describe('점검 중인지 알아보기', () => {
  it('nginx 점검 대답 · Cloudflare가 서버에 못 닿음 · 우리 대답이 아닌 게이트웨이 오류 = 점검', () => {
    expect(isMaintenanceResponse(503, { success: false, error: { code: 'MAINTENANCE' } })).toBe(true);
    expect(isMaintenanceResponse(530, null)).toBe(true);
    expect(isMaintenanceResponse(522, null)).toBe(true);
    expect(isMaintenanceResponse(502, null)).toBe(true);
    expect(isMaintenanceResponse(504, '<html>')).toBe(true);
  });

  it('백엔드가 직접 준 오류(스토어에 못 닿음 502 등)와 보통 대답은 점검이 아님', () => {
    expect(isMaintenanceResponse(502, { success: false, error: { code: 'STORE_UNAVAILABLE' } })).toBe(false);
    expect(isMaintenanceResponse(503, { success: false, error: { code: 'OTHER' } })).toBe(false);
    expect(isMaintenanceResponse(500, null)).toBe(false);
    expect(isMaintenanceResponse(200, { success: true })).toBe(false);
    expect(isMaintenanceResponse(404, null)).toBe(false);
  });
});

describe('점검 중 띠', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    __resetServerStatusForTests();
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock;
  });

  afterEach(() => {
    __resetServerStatusForTests();
    jest.useRealTimers();
  });

  it('잠깐 한 번 실패한 건 다시 확인해 보고 되면 띠를 안 띄움', async () => {
    fetchMock.mockImplementation(() => response(200, { success: true, data: {} }));
    const recovered = jest.fn();
    onServerRecovered(recovered);
    reportServerTrouble();
    await flush();
    expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/v1/app/version', expect.anything());
    expect(useServerStatus.getState().trouble).toBeNull();
    expect(recovered).not.toHaveBeenCalled();
  });

  it('정말 안 되면 띠 → 10초마다 다시 확인 → 다시 되면 띠를 내리고 한 번 알림', async () => {
    fetchMock.mockImplementation(() => response(503, { success: false, error: { code: 'MAINTENANCE' } }));
    const recovered = jest.fn();
    onServerRecovered(recovered);
    reportServerTrouble();
    await flush();
    expect(useServerStatus.getState().trouble).toBe('maintenance');

    // 띠가 떠 있는 동안 다른 요청이 또 실패해도 확인을 겹쳐 하지 않음
    reportServerTrouble();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(SERVER_POLL_MS);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(useServerStatus.getState().trouble).toBe('maintenance');

    fetchMock.mockImplementation(() => response(200, { success: true, data: {} }));
    jest.advanceTimersByTime(SERVER_POLL_MS);
    await flush();
    expect(useServerStatus.getState().trouble).toBeNull();
    expect(recovered).toHaveBeenCalledTimes(1);

    // 다 되면 더 확인하지 않음
    jest.advanceTimersByTime(SERVER_POLL_MS * 3);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('인터넷이 끊기면 offline, "다시 해 보기"는 바로 확인, 다른 요청이 되면 바로 내림', async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError('Network request failed')));
    const recovered = jest.fn();
    onServerRecovered(recovered);
    reportServerTrouble();
    await flush();
    expect(useServerStatus.getState().trouble).toBe('offline');

    await retryServerNow();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(useServerStatus.getState().trouble).toBe('offline');

    markServerOk();
    expect(useServerStatus.getState().trouble).toBeNull();
    expect(recovered).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(SERVER_POLL_MS * 2);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
