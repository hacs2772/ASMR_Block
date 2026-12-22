import { __resetClientForTests, api, ApiError, setSessionExpiredHandler } from '@/api/client';
import { session } from '@/lib/session';
import { markServerOk, reportServerTrouble } from '@/lib/serverStatus';
import i18n from '@/locales';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test/api/v1' }));
jest.mock('@/lib/serverStatus', () => ({
  ...jest.requireActual('@/lib/serverStatus'),
  reportServerTrouble: jest.fn(),
  markServerOk: jest.fn(),
}));
jest.mock('@/lib/session', () => {
  let tokens: { accessToken: string; refreshToken: string } | null = null;
  return {
    session: {
      get: () => tokens,
      save: jest.fn(async (t: { accessToken: string; refreshToken: string }) => { tokens = t; }),
      clear: jest.fn(async () => { tokens = null; }),
      load: jest.fn(async () => tokens),
    },
  };
});

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response);
const html = (status: number) =>
  Promise.resolve({ ok: false, status, json: () => Promise.reject(new SyntaxError('Unexpected token <')) } as unknown as Response);

describe('API 클라이언트', () => {
  let fetchMock: jest.Mock;

  beforeEach(async () => {
    __resetClientForTests();
    await session.save({ accessToken: 'old-access', refreshToken: 'old-refresh' });
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock;
    jest.mocked(reportServerTrouble).mockClear();
    jest.mocked(markServerOk).mockClear();
  });

  it('여러 요청이 동시에 401을 받아도 토큰 갱신은 한 번만 하고, 새 토큰으로 재시도한다', async () => {
    fetchMock.mockImplementation((url: string, init: RequestInit) => {
      const auth = (init.headers as Record<string, string>).Authorization;
      if (url.endsWith('/auth/refresh')) {
        return json(200, { success: true, data: { accessToken: 'new-access', refreshToken: 'new-refresh' } });
      }
      if (auth === 'Bearer old-access') return json(401, { success: false, error: { code: 'UNAUTHORIZED', message: '만료' } });
      return json(200, { success: true, data: { url } });
    });

    const results = await Promise.all([api<{ url: string }>('/playlists'), api<{ url: string }>('/users/me')]);

    expect(results.map((r) => r.url)).toEqual(['http://api.test/api/v1/playlists', 'http://api.test/api/v1/users/me']);
    const refreshCalls = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'));
    expect(refreshCalls).toHaveLength(1);
    expect(JSON.parse(refreshCalls[0][1].body)).toEqual({ refreshToken: 'old-refresh' });
    expect(session.get()).toEqual({ accessToken: 'new-access', refreshToken: 'new-refresh' });
  });

  it('갱신도 실패하면 토큰을 지우고 세션 만료 처리', async () => {
    const expired = jest.fn();
    setSessionExpiredHandler(expired);
    fetchMock.mockImplementation(() => json(401, { success: false, error: { code: 'UNAUTHORIZED', message: '만료' } }));

    await expect(api('/playlists')).rejects.toBeInstanceOf(ApiError);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(session.get()).toBeNull();
  });

  it('서버 오류 메시지를 그대로 전달하고, 네트워크 오류는 안내 문구로', async () => {
    fetchMock.mockImplementationOnce(() => json(400, { success: false, error: { code: 'VALIDATION_ERROR', message: '제목은 필수입니다.' } }));
    await expect(api('/playlists', { method: 'POST', body: {} })).rejects.toMatchObject({ code: 'VALIDATION_ERROR', message: '제목은 필수입니다.' });

    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('Network request failed')));
    await expect(api('/blocks')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('토큰 갱신이 서버에 닿지 못하면(점검·인터넷 끊김) 로그아웃하지 않고 토큰을 그대로 둠', async () => {
    const expired = jest.fn();
    setSessionExpiredHandler(expired);
    fetchMock.mockImplementation((url: string) => {
      if (url.endsWith('/auth/refresh')) return Promise.reject(new TypeError('Network request failed'));
      return json(401, { success: false, error: { code: 'UNAUTHORIZED', message: '만료' } });
    });
    await expect(api('/playlists')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    fetchMock.mockImplementation((url: string) => {
      if (url.endsWith('/auth/refresh')) return html(530);
      return json(401, { success: false, error: { code: 'UNAUTHORIZED', message: '만료' } });
    });
    await expect(api('/playlists')).rejects.toMatchObject({ code: 'MAINTENANCE', status: 503 });

    // 너무 잦음(429)·우리 서버가 아닌 안내 페이지(HTML 403)도 "로그인을 거절"한 게 아님
    for (const answer of [() => json(429, { success: false, error: { code: 'TOO_MANY_REQUESTS', message: '잠시 뒤' } }), () => html(403)]) {
      fetchMock.mockImplementation((url: string) => (url.endsWith('/auth/refresh') ? answer()
        : json(401, { success: false, error: { code: 'UNAUTHORIZED', message: '만료' } })));
      await expect(api('/playlists')).rejects.toBeInstanceOf(ApiError);
    }

    expect(expired).not.toHaveBeenCalled();
    expect(session.get()).toEqual({ accessToken: 'old-access', refreshToken: 'old-refresh' });
    expect(reportServerTrouble).toHaveBeenCalledTimes(4);
  });

  it('점검 중(nginx 503 · Cloudflare 530)이면 점검 안내로, 백엔드가 직접 준 502는 그 오류 그대로', async () => {
    fetchMock.mockImplementationOnce(() => json(503, { success: false, error: { code: 'MAINTENANCE', message: '점검' } }));
    await expect(api('/blocks')).rejects.toMatchObject({ code: 'MAINTENANCE', message: i18n.t('server.maintenance') });
    fetchMock.mockImplementationOnce(() => html(530));
    await expect(api('/blocks')).rejects.toMatchObject({ code: 'MAINTENANCE' });
    expect(reportServerTrouble).toHaveBeenCalledTimes(2);
    expect(markServerOk).not.toHaveBeenCalled();

    fetchMock.mockImplementationOnce(() => json(502, { success: false, error: { code: 'STORE_UNAVAILABLE', message: '스토어에 닿지 못했어요.' } }));
    await expect(api('/me/coins/charge', { method: 'POST', body: {} })).rejects.toMatchObject({ code: 'STORE_UNAVAILABLE', status: 502 });
    expect(markServerOk).toHaveBeenCalledTimes(1);
  });

  it('인터넷이 끊기면 띠를 띄우게 알림', async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('Network request failed')));
    await expect(api('/blocks')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
    expect(reportServerTrouble).toHaveBeenCalledTimes(1);
  });

  it('화면 언어를 Accept-Language로 보냄 (서버가 오류 문장·이름을 그 언어로)', async () => {
    fetchMock.mockImplementation(() => json(200, { success: true, data: null }));
    await api('/blocks');
    expect((fetchMock.mock.calls[0][1].headers as Record<string, string>)['Accept-Language']).toBe('ko');
    await i18n.changeLanguage('en');
    await api('/blocks');
    expect((fetchMock.mock.calls[1][1].headers as Record<string, string>)['Accept-Language']).toBe('en');
    await i18n.changeLanguage('ko');
  });
});
