import { create } from 'zustand';
import { API_URL } from '@/lib/config';

/**
 * 서버가 잠깐 안 될 때 (공개 서버 PC를 다시 켜는 1~2분 · 휴대폰 인터넷이 끊김).
 * 요청이 그렇게 실패하면 api 클라이언트가 알려 주고 → 한 번 더 확인해서 정말이면 화면 위에 띠 → 10초마다 다시 확인 →
 * 다시 되면 띠를 내리고 화면 목록을 새로 받음 (_layout). 잠깐 한 번 실패한 건 띠를 안 띄움
 */
export type ServerTrouble = 'maintenance' | 'offline';

type ServerState = { trouble: ServerTrouble | null; checking: boolean };
export const useServerStatus = create<ServerState>(() => ({ trouble: null, checking: false }));

export const SERVER_POLL_MS = 10_000;

/**
 * 점검 중인지: 웹 nginx가 백엔드가 꺼진 동안 주는 503 MAINTENANCE · Cloudflare가 이 PC에 닿지 못할 때(520~530) ·
 * 우리 대답(success 칸)이 아닌 502/503/504 페이지. 백엔드가 직접 준 502(스토어에 못 닿음 등)는 점검이 아님
 */
export function isMaintenanceResponse(status: number, json: unknown): boolean {
  const body = json && typeof json === 'object' ? (json as { success?: unknown; error?: { code?: unknown } }) : null;
  if (status === 503 && body?.error?.code === 'MAINTENANCE') return true;
  if (status >= 520 && status <= 530) return true;
  return (status === 502 || status === 503 || status === 504) && !(body && 'success' in body);
}

/** 서버가 대답하는지 가볍게 확인 (앱 버전 안내 주소, 로그인 없이). null이면 괜찮음 */
export async function pingServer(): Promise<ServerTrouble | null> {
  try {
    const res = await fetch(`${API_URL}/app/version`, { headers: { Accept: 'application/json' } });
    const json: unknown = await res.json().catch(() => null);
    return isMaintenanceResponse(res.status, json) ? 'maintenance' : null;
  } catch {
    return 'offline';
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
let checking: Promise<void> | null = null;
const recovered = new Set<() => void>();

function stopTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}

function check(): Promise<void> {
  checking ??= (async () => {
    useServerStatus.setState({ checking: true });
    const trouble = await pingServer();
    useServerStatus.setState({ checking: false });
    if (!trouble) {
      markServerOk();
      return;
    }
    useServerStatus.setState({ trouble });
    stopTimer();
    timer = setTimeout(() => void check(), SERVER_POLL_MS);
  })().finally(() => {
    checking = null;
  });
  return checking;
}

/** 요청이 점검·연결 끊김으로 실패했을 때 (api 클라이언트가 부름). 이미 띠가 떠 있으면 하던 대로 다시 확인 */
export function reportServerTrouble(): void {
  if (useServerStatus.getState().trouble) return;
  void check();
}

/** 서버가 대답했을 때 (요청이 하나라도 되면). 띠가 떠 있었으면 내리고 알림 */
export function markServerOk(): void {
  stopTimer();
  if (!useServerStatus.getState().trouble) return;
  useServerStatus.setState({ trouble: null });
  recovered.forEach((fn) => fn());
}

/** 띠의 "다시 해 보기" · 앱으로 돌아왔을 때 */
export function retryServerNow(): Promise<void> {
  stopTimer();
  return check();
}

/** 다시 됐을 때 할 일 (화면 목록 새로 받기). 돌려준 함수를 부르면 그만 */
export function onServerRecovered(fn: () => void): () => void {
  recovered.add(fn);
  return () => {
    recovered.delete(fn);
  };
}

/** 테스트용 */
export function __resetServerStatusForTests() {
  stopTimer();
  checking = null;
  recovered.clear();
  useServerStatus.setState({ trouble: null, checking: false });
}
