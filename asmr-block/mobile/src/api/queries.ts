import { queryOptions } from '@tanstack/react-query';
import { betaGuest } from '@/lib/session';
import { appApi, authApi, catalogApi, coinApi, followApi, hiddenApi, inviteApi, playlistApi, recommendApi, sleepApi, wishApi } from './endpoints';

/**
 * 여러 곳에서 같이 쓰는 목록. 미리 받아 두거나(시작 화면) 한 화면의 칸들을 같이 기다릴 때(홈 · 내 정보)
 * 같은 이름으로 찾아야 두 번 받지 않아서 여기 한 번만 적음
 */
export const queries = {
  /** "베타로 바로 시작"이 열려 있는지 */
  betaStatus: queryOptions({ queryKey: ['beta-status'], queryFn: () => authApi.betaStatus(), staleTime: 10 * 60_000, retry: false }),
  /** 이 기기에 저장된 베타 손님 계정이 있는지 (베타가 끝나도 쓰던 계정으로 들어갈 수 있게) */
  savedGuest: queryOptions({ queryKey: ['saved-guest'], queryFn: async () => !!(await betaGuest.load()), networkMode: 'always', staleTime: 0 }),
  /** 앱 버전 안내 (한 시간마다) */
  appVersion: queryOptions({ queryKey: ['app-version'], queryFn: () => appApi.version(), staleTime: 60 * 60_000 }),
  /** 트리거 종류 (앱을 켠 동안 한 번) */
  categories: queryOptions({ queryKey: ['categories'], queryFn: () => catalogApi.categories(), staleTime: Infinity }),

  // ---------- 홈 ----------
  myCombos: queryOptions({ queryKey: ['playlists', 'mine'], queryFn: () => playlistApi.mine() }),
  /** 아침 카드 "어젯밤 잘 잤어요?" (물어볼 밤이 없으면 null) */
  sleepPending: queryOptions({ queryKey: ['sleep', 'pending'], queryFn: () => sleepApi.pending() }),
  goodCombos: queryOptions({ queryKey: ['sleep', 'good-combos'], queryFn: () => sleepApi.goodCombos() }),
  homeForYou: queryOptions({ queryKey: ['blocks', 'forYou', 'home'], queryFn: () => recommendApi.blocks(10) }),
  homeTrending: queryOptions({ queryKey: ['blocks', 'trending'], queryFn: () => catalogApi.trending(10) }),
  /** 첫 조합 고르기(TriggerPicker)에 쓰는 블록 */
  starterBlocks: queryOptions({ queryKey: ['blocks', 'picker'], queryFn: () => catalogApi.blocks({ size: 100, sort: 'popular' }) }),

  // ---------- 내 정보 ----------
  sleepWeek: queryOptions({ queryKey: ['sleep', 'week'], queryFn: () => sleepApi.week() }),
  wishlist: queryOptions({ queryKey: ['wishlist'], queryFn: () => wishApi.list() }),
  wallet: queryOptions({ queryKey: ['wallet'], queryFn: () => coinApi.wallet() }),
  invite: queryOptions({ queryKey: ['invite'], queryFn: () => inviteApi.mine() }),
  following: queryOptions({ queryKey: ['following'], queryFn: () => followApi.list() }),
  hiddenCreators: queryOptions({ queryKey: ['hidden-creators'], queryFn: () => hiddenApi.list() }),
};
