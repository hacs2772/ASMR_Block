import { ApiError } from '@/api/client';
import { authApi, userApi } from '@/api/endpoints';
import { betaGuest, session } from '@/lib/session';
import { useAuth } from '@/store/auth';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test/api/v1' }));
jest.mock('@/lib/pushNotice', () => ({ disablePush: jest.fn(async () => undefined), forgetPush: jest.fn(async () => undefined) }));
jest.mock('@/api/endpoints', () => ({ authApi: { login: jest.fn(), betaLogin: jest.fn() }, userApi: { me: jest.fn(), update: jest.fn(async () => null) } }));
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

describe('베타로 바로 시작', () => {
  const guest = { email: 'guest@beta', password: 'pw' };
  const tokens = { accessToken: 'a2', refreshToken: 'r2', user: me };

  beforeEach(async () => {
    await session.clear();
    useAuth.setState({ status: 'guest', user: null });
    jest.mocked(authApi.login).mockReset();
    jest.mocked(authApi.betaLogin).mockReset().mockResolvedValue({ ...tokens, email: 'new@beta', password: 'new' } as never);
    jest.mocked(betaGuest.save).mockClear();
    jest.mocked(betaGuest.load).mockResolvedValue(guest);
  });

  it('저장된 손님 계정으로 다시 들어감', async () => {
    jest.mocked(authApi.login).mockResolvedValue(tokens as never);
    await useAuth.getState().betaLogin();
    expect(useAuth.getState()).toMatchObject({ status: 'signedIn', user: me });
    expect(authApi.betaLogin).not.toHaveBeenCalled();
  });

  it.each([
    ['인터넷 끊김', new ApiError(0, 'NETWORK_ERROR', '끊김')],
    ['점검 중', new ApiError(503, 'MAINTENANCE', '점검')],
    ['너무 자주 함', new ApiError(429, 'TOO_MANY_REQUESTS', '잠시 뒤에')],
  ])('%s이면 새 계정을 만들지 않고 저장된 계정을 지킴', async (_, error) => {
    jest.mocked(authApi.login).mockRejectedValue(error);
    await expect(useAuth.getState().betaLogin()).rejects.toBe(error);
    expect(authApi.betaLogin).not.toHaveBeenCalled();
    expect(betaGuest.save).not.toHaveBeenCalled();
    expect(useAuth.getState().status).toBe('guest');
  });

  it('서버가 없는 계정이라고 하면(401) 새 손님 계정으로', async () => {
    jest.mocked(authApi.login).mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', '틀림'));
    await useAuth.getState().betaLogin();
    expect(betaGuest.save).toHaveBeenCalledWith('new@beta', 'new');
    expect(useAuth.getState().status).toBe('signedIn');
  });
});
