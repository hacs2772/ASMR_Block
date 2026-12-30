import { create } from 'zustand';
import { ApiError, isUnreachable } from '@/api/client';
import { authApi, userApi } from '@/api/endpoints';
import type { User } from '@/api/types';
import { betaGuest, session } from '@/lib/session';
import { disablePush, forgetPush } from '@/lib/pushNotice';
import { chosenLang, currentLang, isLang, setLang, type Lang } from '@/locales';

/**
 * 화면 언어 ↔ 계정 언어 맞추기 (나중에 알림·메일을 그 언어로). 웹 store/authStore.js와 같은 규칙.
 * adopt = 로그인: 이 기기에서 직접 고른 언어가 없으면(휴대폰 언어로 자동) 계정에 저장된 언어를 따름.
 * 그 밖에는 지금 화면 언어를 계정에 저장
 */
async function syncLanguage(user: User, adopt: boolean, set: (s: Partial<AuthState>) => void) {
  if (adopt && !chosenLang() && isLang(user.language)) {
    if (user.language !== currentLang()) await setLang(user.language);
    return;
  }
  if (user.language !== currentLang()) {
    userApi.update({ language: currentLang() }).then((u) => set({ user: u })).catch(() => undefined);
  }
}

/** 앱을 켤 때 내 정보를 기다리는 시간. 인터넷이 아주 느리면 로그인한 채로 먼저 시작 (내려받은 조합은 바로 들을 수 있게) */
export const START_WAIT_MS = 5000;

type AuthState = {
  /** loading: 앱 시작 시 저장된 토큰 확인 중 / guest: 비로그인(둘러보기 가능) / signedIn: 로그인 */
  status: 'loading' | 'guest' | 'signedIn';
  user: User | null;
  bootstrap: () => Promise<void>;
  /** 내 정보 다시 받기 (점검이 끝났을 때 · 처음에 못 받았으면) */
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, nickname: string) => Promise<void>;
  /** 베타 기간만: 이 기기의 손님 계정으로 (없으면 새로 만들어) 바로 로그인 */
  betaLogin: () => Promise<void>;
  /** 베타 손님 → 내 계정 (이메일·비밀번호 정하기) */
  claim: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** 언어 바꾸기: 이 기기에 기억 + 로그인했으면 계정에도 */
  changeLanguage: (code: Lang) => Promise<void>;
  deleteAccount: () => Promise<void>;
  /** 토큰이 완전히 만료됐을 때 (api client가 호출) */
  expire: () => void;
};

export const useAuth = create<AuthState>((set, get) => ({
  status: 'loading',
  user: null,

  bootstrap: async () => {
    const tokens = await session.load();
    if (!tokens) {
      set({ status: 'guest', user: null });
      return;
    }
    const slow = setTimeout(() => set({ status: 'signedIn', user: null }), START_WAIT_MS);
    let user: User | null = null;
    let rejected = false;
    try {
      user = await userApi.me();
    } catch (e) {
      rejected = !isUnreachable(e);
    }
    clearTimeout(slow);
    // 느려서 먼저 시작한 사이에 로그아웃했거나 내 정보를 이미 받았으면 그대로 둠
    if (get().status === 'guest' || get().user) return;
    if (rejected) {
      await session.clear();
      set({ status: 'guest', user: null });
      return;
    }
    // 점검 중·인터넷 끊김이면(user = null) 로그인은 그대로 두고 (내려받은 조합은 들을 수 있게) 다시 되면 내 정보를 받음 (_layout)
    set({ status: 'signedIn', user });
  },

  refreshUser: async () => {
    if (get().status !== 'signedIn' || !session.get()) return;
    try {
      set({ user: await userApi.me() });
    } catch {
      // 다음에 다시 (토큰이 만료됐으면 api 클라이언트가 로그아웃시킴)
    }
  },

  login: async (email, password) => {
    const res = await authApi.login(email.trim(), password);
    await session.save({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    // 화면 언어를 먼저 계정 언어에 맞춘 뒤 로그인 상태로 (반대면 로그인 뒤 처음 받는 목록이 휴대폰 언어로 와서 영어·한국어가 섞임)
    await syncLanguage(res.user, true, set);
    set({ status: 'signedIn', user: res.user });
  },

  signup: async (email, password, nickname) => {
    await authApi.signup(email.trim(), password, nickname.trim(), currentLang());
    const res = await authApi.login(email.trim(), password);
    await session.save({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    // 화면 언어를 먼저 계정 언어에 맞춘 뒤 로그인 상태로 (반대면 로그인 뒤 처음 받는 목록이 휴대폰 언어로 와서 영어·한국어가 섞임)
    await syncLanguage(res.user, true, set);
    set({ status: 'signedIn', user: res.user });
  },

  betaLogin: async () => {
    const saved = await betaGuest.load();
    if (saved) {
      try {
        const res = await authApi.login(saved.email, saved.password);
        await session.save({ accessToken: res.accessToken, refreshToken: res.refreshToken });
        await syncLanguage(res.user, true, set);
        set({ status: 'signedIn', user: res.user });
        return;
      } catch (e) {
        // 서버가 "없는 계정"(401)이라고 할 때만 새로 만듦. 인터넷 끊김·점검 중에 새로 만들면
        // 예전 손님 계정을 덮어써서 만든 조합·코인을 다시 못 찾음
        if (!(e instanceof ApiError && e.status === 401)) throw e;
        await betaGuest.clear();
      }
    }
    const res = await authApi.betaLogin(currentLang());
    await session.save({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    await betaGuest.save(res.email, res.password);
    await syncLanguage(res.user, false, set);
    set({ status: 'signedIn', user: res.user });
  },

  claim: async (email, password) => {
    const user = await authApi.claim(email.trim(), password);
    set({ user });
    // 이제 이메일로 로그인하니 이 기기에 저장해 둔 손님 정보는 지움
    await betaGuest.clear().catch(() => undefined);
  },

  logout: async () => {
    // 휴대폰 알림은 로그인이 풀리기 전에 서버에서 이 기기를 지움 (다른 사람이 로그인해도 안 가게)
    await disablePush().catch(() => undefined);
    const tokens = session.get();
    if (tokens) await authApi.logout(tokens.refreshToken).catch(() => undefined);
    await session.clear();
    set({ status: 'guest', user: null });
  },

  changeLanguage: async (code) => {
    await setLang(code);
    const { status, user } = get();
    if (status === 'signedIn' && user && user.language !== code) {
      userApi.update({ language: code }).then((u) => set({ user: u })).catch(() => undefined);
    }
  },

  deleteAccount: async () => {
    await userApi.deleteMe();
    await forgetPush().catch(() => undefined);
    await session.clear();
    set({ status: 'guest', user: null });
  },

  expire: () => set({ status: 'guest', user: null }),
}));
