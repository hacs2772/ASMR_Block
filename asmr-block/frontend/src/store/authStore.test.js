import authApi from '../api/authApi';
import useAuthStore from './authStore';
import useHiddenStore from './hiddenStore';

jest.mock('../api/authApi', () => ({ __esModule: true, default: { login: jest.fn(), betaLogin: jest.fn(), updateMe: jest.fn() } }));
jest.mock('./walletStore', () => ({ __esModule: true, default: { getState: () => ({ clear: () => {} }) } }));

const user = { id: 1, nickname: '베타손님1', language: 'en' };
const saved = { email: 'old@beta', password: 'old' };
const failed = (status) => Object.assign(new Error('실패'), status ? { response: { status, data: {} } } : {});

describe('베타로 바로 시작 (웹)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('betaGuest', JSON.stringify(saved));
    useAuthStore.setState({ user: null, isAuthenticated: false });
    authApi.login.mockReset();
    authApi.betaLogin.mockReset();
    authApi.updateMe.mockResolvedValue({ data: user });
    authApi.betaLogin.mockResolvedValue({ data: { accessToken: 'a', refreshToken: 'r', user, email: 'new@beta', password: 'new' } });
  });

  it.each([['인터넷 끊김', undefined], ['점검 중', 503], ['너무 자주 함', 429]])(
    '%s이면 새 계정을 만들지 않고 저장된 손님 계정을 지킴', async (_, status) => {
      authApi.login.mockRejectedValue(failed(status));
      expect((await useAuthStore.getState().betaLogin()).success).toBe(false);
      expect(authApi.betaLogin).not.toHaveBeenCalled();
      expect(JSON.parse(localStorage.getItem('betaGuest'))).toEqual(saved);
    });

  it('서버가 없는 계정이라고 하면(401) 새 손님 계정으로 바꿈', async () => {
    authApi.login.mockRejectedValue(failed(401));
    expect((await useAuthStore.getState().betaLogin()).success).toBe(true);
    expect(JSON.parse(localStorage.getItem('betaGuest'))).toEqual({ email: 'new@beta', password: 'new' });
  });
});

it('로그아웃하면 앞사람이 숨긴 크리에이터가 같은 브라우저의 다음 사람에게 따라가지 않음', async () => {
  localStorage.clear();
  useHiddenStore.setState({ ids: [7] });
  await useAuthStore.getState().logout();
  expect(useHiddenStore.getState().ids).toEqual([]);
  expect(useAuthStore.getState()).toMatchObject({ user: null, isAuthenticated: false });
});
