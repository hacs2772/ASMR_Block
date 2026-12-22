import { ApiError } from '@/api/client';
import { userApi } from '@/api/endpoints';
import { session } from '@/lib/session';
import { useAuth } from '@/store/auth';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test/api/v1' }));
jest.mock('@/lib/pushNotice', () => ({ disablePush: jest.fn(async () => undefined), forgetPush: jest.fn(async () => undefined) }));
jest.mock('@/api/endpoints', () => ({ authApi: {}, userApi: { me: jest.fn() } }));
jest.mock('@/lib/session', () => {
  let tokens: { accessToken: string; refreshToken: string } | null = null;
  return {
    session: {
      get: () => tokens,
      load: jest.fn(async () => tokens),
      save: jest.fn(async (t: { accessToken: string; refreshToken: string }) => { tokens = t; }),
      clear: jest.fn(async () => { tokens = null; }),
    },
    betaGuest: { load: jest.fn(async () => null), save: jest.fn(), clear: jest.fn() },
  };
});

const me = { id: 7, email: 'a@b.c', nickname: '잠꾸러기', role: 'USER', language: 'ko' };

describe('앱을 켤 때 로그인 확인', () => {
  beforeEach(async () => {
    await session.save({ accessToken: 'a', refreshToken: 'r' });
    useAuth.setState({ status: 'loading', user: null });
    jest.mocked(userApi.me).mockReset();
  });

  it('점검 중·인터넷 끊김이면 로그인을 풀지 않음 (내 정보는 다시 되면 받음)', async () => {
    jest.mocked(userApi.me).mockRejectedValueOnce(new ApiError(503, 'MAINTENANCE', '점검'));
    await useAuth.getState().bootstrap();
    expect(useAuth.getState()).toMatchObject({ status: 'signedIn', user: null });
    expect(session.get()).not.toBeNull();

    jest.mocked(userApi.me).mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', '끊김'));
    await useAuth.getState().bootstrap();
    expect(useAuth.getState().status).toBe('signedIn');
    expect(session.get()).not.toBeNull();

    jest.mocked(userApi.me).mockResolvedValueOnce(me as never);
    await useAuth.getState().refreshUser();
    expect(useAuth.getState().user).toEqual(me);
  });

  it('서버가 이 로그인을 거절하면(401·없는 사람) 로그아웃', async () => {
    jest.mocked(userApi.me).mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', '만료'));
    await useAuth.getState().bootstrap();
    expect(useAuth.getState()).toMatchObject({ status: 'guest', user: null });
    expect(session.get()).toBeNull();
  });
});
