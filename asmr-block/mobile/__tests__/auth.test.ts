import { ApiError } from '@/api/client';
import { authApi, userApi } from '@/api/endpoints';
import { betaGuest, session } from '@/lib/session';
import { START_WAIT_MS, useAuth } from '@/store/auth';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test/api/v1' }));
jest.mock('@/lib/pushNotice', () => ({ disablePush: jest.fn(async () => undefined), forgetPush: jest.fn(async () => undefined) }));
jest.mock('@/api/endpoints', () => ({ authApi: { login: jest.fn(), betaLogin: jest.fn(), claim: jest.fn() }, userApi: { me: jest.fn(), update: jest.fn(async () => null) } }));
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

  it('인터넷이 아주 느리면 로그인한 채로 먼저 시작하고, 내 정보는 늦게라도 채움', async () => {
    jest.useFakeTimers();
    let answer: (user: unknown) => void = () => {};
    jest.mocked(userApi.me).mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }) as never);
    const started = useAuth.getState().bootstrap();
    await jest.advanceTimersByTimeAsync(START_WAIT_MS - 1);
    expect(useAuth.getState().status).toBe('loading');
    await jest.advanceTimersByTimeAsync(1);
    expect(useAuth.getState()).toMatchObject({ status: 'signedIn', user: null });
    answer(me);
    await started;
    expect(useAuth.getState().user).toEqual(me);

    // 늦은 답이 오기 전에 로그아웃했으면 되살아나지 않음
    useAuth.setState({ status: 'loading', user: null });
    jest.mocked(userApi.me).mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }) as never);
    const again = useAuth.getState().bootstrap();
    await jest.advanceTimersByTimeAsync(START_WAIT_MS);
    useAuth.setState({ status: 'guest', user: null });
    answer(me);
    await again;
    expect(useAuth.getState()).toMatchObject({ status: 'guest', user: null });
    jest.useRealTimers();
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

it('손님이 이메일을 정하면 내 계정이 되고, 저장해 둔 손님 정보는 지움 (실패하면 그대로)', async () => {
  jest.mocked(betaGuest.clear).mockReset().mockResolvedValue(undefined);
  jest.mocked(authApi.claim).mockRejectedValueOnce(new ApiError(409, 'CONFLICT', '이미 있음'));
  await expect(useAuth.getState().claim('me@a.b', 'password123')).rejects.toThrow('이미 있음');
  expect(betaGuest.clear).not.toHaveBeenCalled();
  jest.mocked(authApi.claim).mockResolvedValueOnce({ ...me, guest: false } as never);
  await useAuth.getState().claim(' me@a.b ', 'password123');
  expect(authApi.claim).toHaveBeenLastCalledWith('me@a.b', 'password123');
  expect(betaGuest.clear).toHaveBeenCalled();
  expect(useAuth.getState().user).toMatchObject({ guest: false });
});
