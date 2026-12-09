import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { API_URL } from '@/lib/config';
import { session } from '@/lib/session';

/**
 * 오류 기록 (V27, 베타 운영용): 앱에서 오류가 나면 서버로 조용히 보냄 → 관리자 페이지 "오류" 탭.
 * 웹사이트 lib/errorReport.js와 같은 규칙: 한 번 켤 때마다 같은 오류는 한 번·모두 5번까지,
 * 서버 응답 오류(ApiError)·취소는 화면이 이미 안내하니 뺌. 개발 중(__DEV__)에는 안 보냄.
 */
export type ErrorKind = 'error' | 'promise' | 'render' | 'native';

const MAX_PER_RUN = 5;
let sent = 0;
const seen = new Set<string>();

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error && 'message' in error) return String((error as { message: unknown }).message);
  return String(error ?? '');
}

/** 보낼 만한 오류인지 */
export function shouldReport(error: unknown): boolean {
  if (error == null) return false;
  const name = (error as { name?: string }).name;
  if (name === 'ApiError' || name === 'AbortError') return false;
  return messageOf(error).trim() !== '';
}

/** 서버로 보낼 내용 (테스트에서 확인) */
export function errorBody(kind: ErrorKind, error: unknown, page?: string, extraStack?: string) {
  const stack = [(error as { stack?: string })?.stack, extraStack].filter(Boolean).join('\n').slice(0, 6000);
  return {
    client: 'app' as const,
    kind,
    message: messageOf(error).trim().slice(0, 1000),
    stack: stack || undefined,
    page: page?.slice(0, 200),
    appVersion: Constants.expoConfig?.version,
    platform: `${Platform.OS} ${String(Platform.Version ?? '')}`.trim().slice(0, 60),
  };
}

let currentPage: string | undefined;
/** 지금 화면 경로 (오류가 어느 화면에서 났는지, ?뒤는 안 보냄) */
export function setErrorPage(pathname: string) {
  currentPage = pathname.split('?')[0];
}

export function reportError(kind: ErrorKind, error: unknown, extraStack?: string) {
  try {
    if (__DEV__ || !shouldReport(error)) return;
    const body = errorBody(kind, error, currentPage, extraStack);
    const key = `${kind}|${body.message}`;
    if (seen.has(key) || sent >= MAX_PER_RUN) return;
    seen.add(key);
    sent += 1;
    const token = session.get()?.accessToken;
    void fetch(`${API_URL}/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    }).catch(() => {});
  } catch {
    // 오류 기록이 또 오류를 내지 않게
  }
}

type GlobalErrorUtils = {
  setGlobalHandler: (cb: (error: unknown, isFatal?: boolean) => void) => void;
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
};

let installed = false;
/** 앱을 켤 때 한 번: 화면 밖에서 난 오류도 받음 (원래 처리는 그대로 이어서) */
export function installErrorReporting() {
  if (installed) return;
  installed = true;
  const utils = (globalThis as { ErrorUtils?: GlobalErrorUtils }).ErrorUtils;
  if (utils) {
    const previous = utils.getGlobalHandler();
    utils.setGlobalHandler((error, isFatal) => {
      reportError(isFatal ? 'native' : 'error', error);
      previous(error, isFatal);
    });
  } else if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('error', (e) => reportError('error', e.error ?? e.message));
    window.addEventListener('unhandledrejection', (e) => reportError('promise', e.reason));
  }
}
