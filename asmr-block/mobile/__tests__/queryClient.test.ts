import { focusManager, QueryObserver } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';
import { queryClient, watchAppFocus, watchPerson } from '@/api/queryClient';
import { useAuth } from '@/store/auth';
import { useEditor } from '@/store/editor';
import { useHidden } from '@/store/hidden';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test/api/v1' }));
jest.mock('@/lib/pushNotice', () => ({ disablePush: jest.fn(async () => undefined), forgetPush: jest.fn(async () => undefined) }));

const user = (id: number) => ({ id, email: `${id}@b.c`, nickname: `사람${id}`, role: 'USER', language: 'ko' }) as never;

/** 화면에 떠 있는 목록 하나 (몇 번 받았는지 셈) */
function onScreen(queryKey: string[], options: { enabled?: boolean; refetchInterval?: number } = {}) {
  let times = 0;
  const observer = new QueryObserver(queryClient, { queryKey, queryFn: async () => `${queryKey[0]} ${++times}`, ...options });
  const leave = observer.subscribe(() => undefined);
  return { leave, times: () => times, data: () => observer.getCurrentResult().data };
}
const settle = () => jest.advanceTimersByTimeAsync(1);

// 앱에서는 QueryClientProvider가 켜 줌
beforeEach(() => {
  jest.useFakeTimers();
  queryClient.mount();
});
afterEach(() => {
  queryClient.unmount();
  queryClient.clear();
  focusManager.setFocused(undefined);
  jest.useRealTimers();
});

describe('앱으로 돌아올 때', () => {
  let change: (state: AppStateStatus) => void;
  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, handler) => {
      change = handler as typeof change;
      return { remove: jest.fn() } as never;
    });
    watchAppFocus();
  });

  it('밤새 켜 둔 앱을 아침에 다시 열면 어제 받은 목록을 새로 받음 (30초 안에 돌아오면 그대로)', async () => {
    const list = onScreen(['sleep']);
    await settle();
    expect(list.times()).toBe(1);

    change('background');
    await jest.advanceTimersByTimeAsync(10_000);
    change('active');
    await settle();
    expect(list.times()).toBe(1);

    change('background');
    await jest.advanceTimersByTimeAsync(8 * 3600_000);
    change('active');
    await settle();
    expect(list.data()).toBe('sleep 2');
    list.leave();
  });

  it('자는 동안(뒤에 있는 동안)에는 1분마다 묻지 않음', async () => {
    const bell = onScreen(['notifications'], { refetchInterval: 60_000 });
    await jest.advanceTimersByTimeAsync(3 * 60_000);
    expect(bell.times()).toBe(4);
    change('background');
    await jest.advanceTimersByTimeAsync(8 * 3600_000);
    expect(bell.times()).toBe(4);
    change('active');
    await settle();
    expect(bell.times()).toBe(5);
    bell.leave();
  });

  it('제어 센터를 내리거나 전화가 온 것(inactive)은 떠난 것으로 안 봄', async () => {
    const list = onScreen(['blocks']);
    await jest.advanceTimersByTimeAsync(60_000);
    change('inactive');
    change('active');
    await settle();
    expect(list.times()).toBe(1);
    list.leave();
  });
});

describe('사람이 바뀔 때', () => {
  let stop: () => void;
  beforeEach(() => {
    useAuth.setState({ status: 'loading', user: null });
    useEditor.setState(useEditor.getInitialState());
    stop = watchPerson();
    useAuth.setState({ status: 'signedIn', user: user(1) });
  });
  afterEach(() => stop());

  it('로그아웃하면 앞사람 것을 비우고, 보이는 화면 것은 다시 받음 (누구에게나 같은 것은 그대로)', async () => {
    queryClient.setQueryData(['playlists', 'mine'], '첫째 사람 조합');
    queryClient.setQueryData(['beta-status'], '열림');
    useHidden.setState({ ids: [7] });
    const wallet = onScreen(['wallet']);
    await settle();
    expect(wallet.data()).toBe('wallet 1');

    useAuth.setState({ status: 'guest', user: null });
    expect(queryClient.getQueryData(['playlists', 'mine'])).toBeUndefined();
    expect(wallet.data()).toBeUndefined();
    expect(queryClient.getQueryData(['beta-status'])).toBe('열림');
    expect(useHidden.getState().ids).toEqual([]);
    await settle();
    expect(wallet.data()).toBe('wallet 2');
    wallet.leave();
  });

  it('처음 켤 때 · 늦게 온 내 정보 · 닉네임을 바꾼 것은 사람이 바뀐 게 아님', async () => {
    queryClient.setQueryData(['playlists', 'mine'], '내 조합');
    useAuth.setState({ user: null });
    useAuth.setState({ user: user(1) });
    useAuth.setState({ user: { ...(user(1) as object), nickname: '새 이름' } as never });
    expect(queryClient.getQueryData(['playlists', 'mine'])).toBe('내 조합');
  });

  it('쌓던 조합: 같은 사람이 다시 들어오면 그대로, 다른 사람이 들어오면 비움', () => {
    useEditor.getState().initNew();
    useEditor.getState().setTitle('쌓던 조합');
    useAuth.setState({ status: 'guest', user: null });
    useAuth.setState({ status: 'signedIn', user: user(1) });
    expect(useEditor.getState()).toMatchObject({ title: '쌓던 조합', sessionKey: 'new' });

    useAuth.setState({ status: 'guest', user: null });
    useAuth.setState({ status: 'signedIn', user: user(2) });
    expect(useEditor.getState()).toMatchObject({ title: '', sessionKey: null, isModified: false });
  });
});
