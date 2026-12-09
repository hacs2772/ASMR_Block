/**
 * 오류 기록 (V27, 베타 운영용): 화면에서 오류가 나면 서버로 조용히 보냄 → 관리자 페이지 "오류" 탭.
 * - 한 화면에서 같은 오류는 한 번, 모두 5번까지 (오류가 계속 나도 서버를 두드리지 않게)
 * - 서버 응답 오류(axios)는 화면이 이미 안내하니 빼고, 주소는 경로만 (?뒤 초대 코드 같은 것은 안 보냄)
 * - 개발 중(npm start)·테스트(jest)에는 안 보냄. 보내다 실패해도 화면에는 아무 일 없음
 */
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080/api/v1';
const MAX_PER_PAGE = 5;

let sent = 0;
const seen = new Set();

/** 지금 화면 파일 이름의 해시 (main.1a2b3c.js → 1a2b3c): 어느 배포에서 난 오류인지 */
function buildId() {
  const src = document.querySelector('script[src*="/static/js/main."]')?.getAttribute('src') || '';
  return src.match(/main\.([0-9a-f]+)\.js/)?.[1];
}

function platform() {
  const ua = navigator.userAgent || '';
  return /Mobi|Android|iPhone|iPad/.test(ua) ? 'web phone' : 'web pc';
}

/** 보낼 만한 오류인지 (서버 응답 오류·취소·빈 오류는 뺌) */
export function shouldReport(error) {
  if (!error) return false;
  if (error.isAxiosError || error.name === 'AxiosError' || error.name === 'CanceledError' || error.name === 'AbortError') return false;
  const message = String(error.message ?? error).trim();
  return message !== '' && !/^Script error\.?$/.test(message);
}

export function reportError(kind, error, extraStack) {
  try {
    if (process.env.NODE_ENV !== 'production' || !shouldReport(error)) return;
    const message = String(error.message ?? error).trim();
    const key = `${kind}|${message}`;
    if (seen.has(key) || sent >= MAX_PER_PAGE) return;
    seen.add(key);
    sent += 1;
    const stack = [error.stack, extraStack].filter(Boolean).join('\n').slice(0, 6000);
    const token = localStorage.getItem('accessToken');
    fetch(`${API_BASE_URL}/client-errors`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({
        client: 'web',
        kind,
        message: message.slice(0, 1000),
        stack: stack || undefined,
        page: window.location.pathname.slice(0, 200),
        appVersion: buildId(),
        platform: platform(),
      }),
    }).catch(() => {});
  } catch {
    /* 오류 기록이 또 오류를 내지 않게 */
  }
}

/** 처음 한 번: 처리 안 된 오류·비동기 오류를 받음 */
let installed = false;
export function installErrorReporting() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => reportError('error', e.error || e.message));
  window.addEventListener('unhandledrejection', (e) => reportError('promise', e.reason));
}
