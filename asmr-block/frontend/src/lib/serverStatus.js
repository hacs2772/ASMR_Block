import { create } from 'zustand';

/**
 * 서버가 잠깐 안 될 때 (공개 서버 PC를 다시 켜는 1~2분 · 인터넷이 끊김). 앱 lib/serverStatus.ts와 같은 규칙.
 * 요청이 그렇게 실패하면 axiosInstance가 알려 주고 → 한 번 더 확인해서 정말이면 머리글 아래 띠 → 10초마다 다시 확인 →
 * 다시 되면 "다시 열렸어요 · 새로 고침"(웹은 화면마다 따로 받아서 새로 고침으로). 잠깐 한 번 실패한 건 띠를 안 띄움
 */
export const SERVER_POLL_MS = 10_000;
/** "다시 열렸어요"를 보여 주는 시간 */
export const BACK_SHOW_MS = 8_000;

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080/api/v1';

/** trouble: null | 'maintenance' | 'offline', back: 방금 다시 열렸는지 */
export const useServerStatus = create(() => ({ trouble: null, checking: false, back: false }));

/**
 * 점검 중인지: 웹 nginx가 백엔드가 꺼진 동안 주는 503 MAINTENANCE · Cloudflare가 이 PC에 닿지 못할 때(520~530) ·
 * 우리 대답(success 칸)이 아닌 502/503/504 페이지. 백엔드가 직접 준 502(스토어에 못 닿음 등)는 점검이 아님
 */
export function isMaintenanceResponse(status, body) {
  const obj = body && typeof body === 'object' ? body : null;
  if (status === 503 && obj?.error?.code === 'MAINTENANCE') return true;
  if (status >= 520 && status <= 530) return true;
  return (status === 502 || status === 503 || status === 504) && !(obj && 'success' in obj);
}

/** 서버가 대답하는지 가볍게 확인 (앱 버전 안내 주소, 로그인 없이). null이면 괜찮음 */
export async function pingServer() {
  try {
    const res = await fetch(`${API_BASE_URL}/app/version`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    const body = await res.json().catch(() => null);
    return isMaintenanceResponse(res.status, body) ? 'maintenance' : null;
  } catch {
    return 'offline';
  }
}

let timer = null;
let backTimer = null;
let checking = null;

function stopTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}

function check() {
  if (!checking) {
    checking = (async () => {
      useServerStatus.setState({ checking: true });
      const trouble = await pingServer();
      useServerStatus.setState({ checking: false });
      if (!trouble) {
        markServerOk();
        return;
      }
      if (backTimer) clearTimeout(backTimer);
      useServerStatus.setState({ trouble, back: false });
      stopTimer();
      timer = setTimeout(() => { check(); }, SERVER_POLL_MS);
    })().finally(() => { checking = null; });
  }
  return checking;
}

/** 요청이 점검·연결 끊김으로 실패했을 때. 이미 띠가 떠 있으면 하던 대로 다시 확인 */
export function reportServerTrouble() {
  if (useServerStatus.getState().trouble) return;
  check();
}

/** 서버가 대답했을 때. 띠가 떠 있었으면 "다시 열렸어요"로 바꿨다가 잠시 뒤 내림 */
export function markServerOk() {
  stopTimer();
  if (!useServerStatus.getState().trouble) return;
  useServerStatus.setState({ trouble: null, back: true });
  if (backTimer) clearTimeout(backTimer);
  backTimer = setTimeout(() => useServerStatus.setState({ back: false }), BACK_SHOW_MS);
}

/** 띠의 "다시 해 보기" · 탭으로 돌아왔을 때 */
export function retryServerNow() {
  stopTimer();
  return check();
}

/** 테스트용 */
export function resetServerStatusForTests() {
  stopTimer();
  if (backTimer) clearTimeout(backTimer);
  backTimer = null;
  checking = null;
  useServerStatus.setState({ trouble: null, checking: false, back: false });
}
