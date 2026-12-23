import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { useAuth } from '@/store/auth';
import { useEditor } from '@/store/editor';
import { useHidden } from '@/store/hidden';
import { queries } from './queries';

/** 서버에서 받은 목록을 기억해 두는 곳 (30초 안에 다시 열면 그대로 보여 줌) */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

/**
 * 앱으로 돌아오면 30초 넘게 지난 목록을 저절로 새로 받고, 뒤에 있는 동안은 1분마다 묻는 것(알림 수)을 쉼.
 * 휴대폰에는 브라우저의 "화면이 다시 보임" 신호가 없어서 직접 이어 줌. 밤새 소리를 틀면 앱이 꺼지지 않아서,
 * 안 이으면 아침에 열어도 어제 본 홈 그대로라 "어젯밤 잘 잤어요?"가 안 뜨고, 자는 동안에도 1분마다 서버에 물음.
 * 제어 센터를 잠깐 내린 것(inactive)은 떠난 것으로 안 봄
 */
export function watchAppFocus(): void {
  focusManager.setEventListener((setFocused) => {
    setFocused(AppState.currentState !== 'background');
    const sub = AppState.addEventListener('change', (state) => setFocused(state !== 'background'));
    return () => sub.remove();
  });
}

/** 누구에게나 같은 것이라 사람이 바뀌어도 그대로 두는 목록 */
const FOR_EVERYONE = ['beta-status', 'app-version', 'categories', 'tags', 'upload-policy', 'ads'];

/**
 * 사람이 바뀌면(로그인 · 로그아웃 · 탈퇴) 앞사람 것을 모두 비우고, 지금 보이는 화면 것만 새 사람으로 다시 받음.
 * 안 비우면 로그아웃한 홈이나 다음 사람의 홈·내 코인에 앞사람의 조합과 코인이 남아 보임.
 * 쌓던 조합은 정말 다른 사람이 들어왔을 때만 비움 (로그인이 풀려서 같은 사람이 다시 들어온 것이면 이어서)
 */
export function watchPerson(): () => void {
  let lastId: number | null = null;
  return useAuth.subscribe((now, before) => {
    const id = now.user?.id ?? null;
    const previous = lastId;
    lastId = id ?? lastId;
    if (before.status === 'loading') return;
    const swapped = id !== null && before.user !== null && before.user.id !== id;
    if (now.status === before.status && !swapped) return;

    const cache = queryClient.getQueryCache();
    for (const query of cache.getAll()) {
      if (FOR_EVERYONE.includes(String(query.queryKey[0]))) continue;
      if (query.getObserversCount() > 0) query.reset();
      else cache.remove(query);
    }
    useHidden.setState({ ids: [] });
    if (id !== null && previous !== null && previous !== id) useEditor.setState(useEditor.getInitialState());
    // 화면이 새 사람 것으로 다시 그려진 다음에 (로그아웃이면 내 것을 묻던 목록은 이미 꺼져 있음)
    setTimeout(() => void queryClient.refetchQueries({ type: 'active', stale: true }, { cancelRefetch: false }), 0);
  });
}

/** 홈 첫 화면에 보일 것을 미리 받음 (시작 화면이 떠 있는 동안). 못 받은 것은 홈이 다시 받음 */
export async function preloadHome(signedIn: boolean): Promise<void> {
  const common = [queryClient.prefetchQuery(queries.appVersion), queryClient.prefetchQuery(queries.homeTrending)];
  if (!signedIn) {
    await Promise.all([...common, queryClient.prefetchQuery(queries.betaStatus)]);
    return;
  }
  // 조합이 하나도 없으면 홈이 트리거 고르기라, 거기 보일 블록도
  const mine = queryClient.fetchQuery(queries.myCombos).catch(() => null).then((page) => (page?.content.length === 0
    ? Promise.all([queryClient.prefetchQuery(queries.categories), queryClient.prefetchQuery(queries.starterBlocks)]) : null));
  await Promise.all([
    ...common, mine, queryClient.prefetchQuery(queries.sleepPending),
    queryClient.prefetchQuery(queries.goodCombos), queryClient.prefetchQuery(queries.homeForYou),
  ]);
}
