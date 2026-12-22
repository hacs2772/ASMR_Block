import { API_URL } from '@/lib/config';
import { session, type Tokens } from '@/lib/session';
import { isMaintenanceResponse, markServerOk, reportServerTrouble } from '@/lib/serverStatus';
import i18n, { currentLang } from '@/locales';

/** 서버가 보낸 오류 (ApiResponse.error) */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** 토큰 만료(401) 시 한 번 갱신 후 재시도 (기본 true) */
  retryOnUnauthorized?: boolean;
};

/**
 * 서버에 닿지 못한 오류인지 (인터넷 끊김 · 점검 중 · 서버 오류). 이럴 땐 로그아웃하지 않고 다시 되기를 기다림
 * (예전엔 공개 서버를 다시 켜는 동안 앱을 열면 로그인이 풀렸음)
 */
export function isUnreachable(e: unknown): boolean {
  return e instanceof ApiError && (e.code === 'NETWORK_ERROR' || e.code === 'MAINTENANCE' || e.status >= 500);
}

/** 인터넷 끊김 안내 (개발할 때는 PC 서버를 켰는지·같은 와이파이인지) */
function networkError(): ApiError {
  return new ApiError(0, 'NETWORK_ERROR', i18n.t(__DEV__ ? 'errors.networkDev' : 'errors.network'));
}

function maintenanceError(): ApiError {
  return new ApiError(503, 'MAINTENANCE', i18n.t('server.maintenance'));
}

// 토큰이 완전히 만료되면(갱신 실패) 호출됨 → 로그인 화면으로 보내는 용도
let onSessionExpired: () => void = () => {};
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

// refreshToken은 한 번 쓰면 바뀌므로, 여러 요청이 동시에 401을 받아도 갱신은 한 번만
// 서버가 갱신을 거절했을 때(rejected)만 로그아웃, 서버에 닿지 못했으면(offline·maintenance) 토큰을 그대로 둠
type RefreshResult = 'ok' | 'rejected' | 'offline' | 'maintenance';
let refreshing: Promise<RefreshResult> | null = null;

async function refreshTokens(): Promise<RefreshResult> {
  const current = session.get();
  if (!current) return 'rejected';
  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    });
  } catch {
    return 'offline';
  }
  const json = await res.json().catch(() => null);
  if (res.ok && json?.success) {
    await session.save(json.data as Tokens);
    return 'ok';
  }
  // 우리 서버가 갱신을 거절했을 때만 로그아웃 (점검 중·서버 오류·너무 잦음 429·통신사 안내 페이지는 로그인 그대로)
  const rejected = json?.success === false && res.status < 500 && res.status !== 429;
  return rejected ? 'rejected' : 'maintenance';
}

function refreshOnce(): Promise<RefreshResult> {
  refreshing ??= refreshTokens().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, retryOnUnauthorized = true } = options;
  // 화면 언어: 서버가 오류 문장·트리거 이름·블록/조합 영어 제목을 그 언어로
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': currentLang() };
  // 파일 업로드(FormData)는 경계값이 붙은 Content-Type을 fetch가 직접 정함
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  const tokens = session.get();
  if (tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    reportServerTrouble();
    throw networkError();
  }

  if (res.status === 401 && retryOnUnauthorized && tokens && !path.startsWith('/auth/')) {
    const refreshed = await refreshOnce();
    if (refreshed === 'ok') {
      return api<T>(path, { ...options, retryOnUnauthorized: false });
    }
    if (refreshed !== 'rejected') {
      reportServerTrouble();
      throw refreshed === 'offline' ? networkError() : maintenanceError();
    }
    await session.clear();
    onSessionExpired();
  }

  const json = await res.json().catch(() => null);
  if (isMaintenanceResponse(res.status, json)) {
    reportServerTrouble();
    throw maintenanceError();
  }
  markServerOk();
  if (!res.ok || !json?.success) {
    throw new ApiError(
      res.status,
      json?.error?.code ?? 'UNKNOWN',
      json?.error?.message ?? i18n.t('errors.generic'),
    );
  }
  return json.data as T;
}

/** 테스트용: 진행 중인 갱신 상태 초기화 */
export function __resetClientForTests() {
  refreshing = null;
  onSessionExpired = () => {};
}
