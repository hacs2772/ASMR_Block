import axios from 'axios';
import i18n, { currentLang } from '../locales';
import { isMaintenanceResponse, markServerOk, reportServerTrouble } from '../lib/serverStatus';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080/api/v1';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 요청 인터셉터 - 토큰 + 화면 언어 (서버가 오류 문장·트리거 이름·블록/조합 영어 제목을 그 언어로)
axiosInstance.interceptors.request.use(
  (config) => {
    config.headers['Accept-Language'] = currentLang();
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 토큰 갱신은 동시에 한 번만 (refreshToken은 한 번 쓰면 바뀌기 때문에,
// 여러 요청이 동시에 401을 받아도 갱신 요청은 하나만 보내고 결과를 같이 씀)
let refreshPromise = null;

const refreshTokens = async () => {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) {
    throw new Error('no refresh token');
  }
  const response = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
  const { accessToken, refreshToken: newRefreshToken } = response.data.data;
  localStorage.setItem('accessToken', accessToken);
  localStorage.setItem('refreshToken', newRefreshToken);
  return accessToken;
};

const isAuthRequest = (url = '') => url.includes('/auth/');

/**
 * 갱신이 서버에 닿지 못했는지 (인터넷 끊김 · 점검 중 · 서버 오류 · 너무 잦음 429 · 우리 서버가 아닌 안내 페이지).
 * 이럴 땐 로그아웃하지 않고 토큰을 그대로 둠 (예전엔 공개 서버를 다시 켜는 동안 토큰이 만료되면 로그인이 풀렸음)
 */
const refreshUnreachable = (e) => axios.isAxiosError(e)
  && (!e.response || e.response.status >= 500 || e.response.status === 429 || e.response.data?.success !== false);

/** 점검 중 대답(nginx 503 · Cloudflare 오류 페이지)은 화면 언어의 안내 한 줄로 바꿔 둠 → errorMessage(e)가 그 글을 보여 줌 */
function asMaintenance(error) {
  error.response.data = { success: false, data: null, error: { code: 'MAINTENANCE', message: i18n.t('server.maintenance') } };
  return error;
}

// 응답 인터셉터 - 서버가 대답했는지 알려 주고(점검 중 띠), Access Token 만료(401) 시 자동 갱신 후 재시도
axiosInstance.interceptors.response.use(
  (response) => {
    markServerOk();
    return response;
  },
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    if (!error.response) {
      reportServerTrouble();
      error.message = i18n.t('server.offline'); // "Network Error" 대신 화면 언어로
      return Promise.reject(error);
    }
    if (isMaintenanceResponse(error.response.status, error.response.data)) {
      reportServerTrouble();
      return Promise.reject(asMaintenance(error));
    }
    markServerOk();
    const originalRequest = error.config;

    if (error.response.status === 401 && originalRequest && !originalRequest._retry
        && !isAuthRequest(originalRequest.url)) {
      originalRequest._retry = true;

      try {
        refreshPromise = refreshPromise || refreshTokens().finally(() => { refreshPromise = null; });
        const accessToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        if (refreshUnreachable(refreshError)) {
          // 서버에 닿지 못함 → 로그인은 그대로, 다시 되면 이어서
          reportServerTrouble();
          return Promise.reject(error);
        }
        // 서버가 갱신을 거절함 → 다시 로그인
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('auth-storage');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
