import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import authApi from '../api/authApi';
import useHiddenStore from './hiddenStore';
import useWalletStore from './walletStore';
import i18n, { currentLang, LANG_KEY, setLang } from '../locales';

/**
 * 화면 언어 ↔ 계정 언어 맞추기 (나중에 알림·메일을 그 언어로 보내려고).
 * adopt = 로그인: 이 브라우저에서 직접 고른 언어가 없으면(브라우저 언어로 자동) 계정에 저장된 언어를 따름.
 * 그 밖에는 지금 화면 언어를 계정에 저장
 */
function syncLanguage(user, adopt, set) {
  if (!user) return;
  let chosen = null;
  try { chosen = localStorage.getItem(LANG_KEY); } catch { /* 괜찮음 */ }
  if (adopt && !chosen && (user.language === 'ko' || user.language === 'en')) {
    if (user.language !== currentLang()) setLang(user.language);
    return;
  }
  if (user.language !== currentLang()) {
    authApi.updateMe({ language: currentLang() }).then((r) => set({ user: r.data })).catch(() => {});
  }
}

/** 이 브라우저에 저장해 둔 베타 손님 계정 { email, password } (없거나 깨졌으면 null) */
export function savedGuest() {
  try { return JSON.parse(localStorage.getItem('betaGuest') || 'null'); } catch { return null; }
}

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      // 로그인
      login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.login({ email, password });
          const { accessToken, refreshToken, user } = response.data;
          
          localStorage.setItem('accessToken', accessToken);
          localStorage.setItem('refreshToken', refreshToken);
          
          set({
            user,
            isAuthenticated: true,
            isLoading: false,
          });
          syncLanguage(user, true, set);

          return { success: true };
        } catch (error) {
          const message = error.response?.data?.error?.message || i18n.t('errors.loginFailed');
          set({ error: message, isLoading: false });
          return { success: false, error: message, status: error.response?.status };
        }
      },

      /**
       * 베타로 바로 시작: 이 브라우저에 저장된 손님 계정이 있으면 그걸로, 없으면 새로 만들어 로그인.
       * 저장된 계정으로 못 들어가도 서버가 "없는 계정"(401)이라고 할 때만 새로 만듦
       * (인터넷 끊김·점검 중에 새로 만들면 예전 손님 계정을 덮어써서 만든 조합을 다시 못 찾음)
       * (정식 출시 때 서버에서 끄면 버튼이 사라짐)
       */
      betaLogin: async () => {
        set({ isLoading: true, error: null });
        try {
          const saved = savedGuest();
          if (saved?.email) {
            const again = await get().login(saved.email, saved.password);
            if (again.success) return { success: true };
            if (again.status !== 401) return { success: false, error: again.error };
            localStorage.removeItem('betaGuest'); // 이제 없는 계정
          }
          const response = await authApi.betaLogin(currentLang());
          const { accessToken, refreshToken, user, email, password } = response.data;
          localStorage.setItem('accessToken', accessToken);
          localStorage.setItem('refreshToken', refreshToken);
          localStorage.setItem('betaGuest', JSON.stringify({ email, password }));
          set({ user, isAuthenticated: true, isLoading: false });
          syncLanguage(user, false, set);
          return { success: true };
        } catch (error) {
          const message = error.response?.data?.error?.message || i18n.t('errors.betaFailed');
          set({ error: message, isLoading: false });
          return { success: false, error: message };
        }
      },

      /** 베타 손님 → 내 계정: 이제 이메일로 로그인하니 이 브라우저에 저장해 둔 손님 정보는 지움 */
      claim: async (email, password) => {
        try {
          const response = await authApi.claim({ email, password });
          localStorage.removeItem('betaGuest');
          set({ user: response.data });
          return { success: true };
        } catch (error) {
          return { success: false, error: error.response?.data?.error?.message || i18n.t('claim.failed') };
        }
      },

      // 회원가입
      signup: async (data) => {
        set({ isLoading: true, error: null });
        try {
          await authApi.signup({ language: currentLang(), ...data });
          set({ isLoading: false });
          return { success: true };
        } catch (error) {
          const message = error.response?.data?.error?.message || i18n.t('errors.signupFailed');
          set({ error: message, isLoading: false });
          return { success: false, error: message };
        }
      },

      // 로그아웃 (서버 요청이 실패해도 화면에서는 로그아웃 처리)
      logout: async () => {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          try {
            await authApi.logout(refreshToken);
          } catch (e) {
            // 무시 - 이미 만료된 토큰 등
          }
        }
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        // 같은 브라우저에서 다음 사람이 들어와도 앞사람의 코인·숨긴 크리에이터가 따라가지 않게
        window.dispatchEvent(new Event('asmr:logout')); // 듣던 조합도 닫음 (store/playerStore.js)
        useWalletStore.getState().clear();
        useHiddenStore.setState({ ids: [] });
        set({
          user: null,
          isAuthenticated: false,
        });
      },

      // 내 정보 조회
      fetchMe: async () => {
        const token = localStorage.getItem('accessToken');
        if (!token) {
          set({ isAuthenticated: false });
          return;
        }
        
        try {
          const response = await authApi.getMe();
          set({
            user: response.data,
            isAuthenticated: true,
          });
        } catch (error) {
          // 점검 중·인터넷 끊김이면 이 브라우저에 기억해 둔 로그인 그대로 (다시 되면 다시 받음, App.js)
          const status = error?.response?.status;
          if (!error?.response || status >= 500) return;
          set({
            user: null,
            isAuthenticated: false,
          });
        }
      },

      // 내 정보 수정
      updateMe: async (data) => {
        try {
          const response = await authApi.updateMe(data);
          set({ user: response.data });
          return { success: true };
        } catch (error) {
          return { success: false };
        }
      },

      // 에러 초기화
      clearError: () => set({ error: null }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

export default useAuthStore;
