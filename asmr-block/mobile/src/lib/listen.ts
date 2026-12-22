/**
 * "오래 들음" 재기: 재생 중인 시간(시계 기준)을 모아 단계(10분·30분·1시간·2시간·4시간·8시간)를 넘을 때마다 알려 줌 (웹 lib/listen.js와 같음).
 * 10분 = 관리자 통계 "잠들 때까지 들었는지", 그 뒤 단계 = 잠 기록 "얼마나 들었는지".
 * 화면이 꺼져 타이머가 멈춰도, 다시 확인할 때 재생 중이던 시간까지 셈. 멈춘 동안은 세지 않음.
 * 3시간 넘게 멈췄다 다시 틀면 새 밤으로 보고 처음부터 (화면을 켜 둔 채 매일 같은 조합을 들어도 밤마다 기록되게)
 */
export const LISTEN_MINUTES = 10;
export const LISTEN_STEPS = [10, 30, 60, 120, 240, 480];
/** 이만큼 멈췄다 다시 틀면 새 밤 → 단계를 처음부터 */
export const NEW_NIGHT_AFTER_MS = 3 * 60 * 60000;
/** 이만큼 멈췄다 다시 틀면 새로 튼 것 → 재생 기록을 다시 보냄 (서버도 30분 안은 한 번만 셈) */
export const NEW_PLAY_AFTER_MS = 30 * 60000;

/** 새로 튼 것인지: 이 조합을 처음 틀거나(pausedAt = null) 멈춘 지 30분이 넘었으면 */
export const isNewPlay = (pausedAt: number | null, now: number): boolean => pausedAt === null || now - pausedAt >= NEW_PLAY_AFTER_MS;

export type ListenMeter = {
  play: (now: number) => void;
  pause: (now: number) => void;
  listened: (now: number) => number;
  /** 새로 넘은 단계(분) — 한꺼번에 여러 단계를 넘었으면 가장 큰 것 하나, 없으면 0 */
  check: (now: number) => number;
};

export function createListenMeter(steps: number | number[] = LISTEN_STEPS): ListenMeter {
  const list = (Array.isArray(steps) ? steps : [steps]).slice().sort((a, b) => a - b);
  let total = 0;
  let since: number | null = null;
  let next = 0;
  let pausedAt: number | null = null;
  const listened = (now: number) => total + (since !== null ? Math.max(0, now - since) : 0);
  return {
    play(now) {
      if (since !== null) return;
      if (pausedAt !== null && now - pausedAt >= NEW_NIGHT_AFTER_MS) {
        total = 0;
        next = 0;
      }
      since = now;
    },
    pause(now) {
      if (since !== null) {
        total += Math.max(0, now - since);
        since = null;
        pausedAt = now;
      }
    },
    listened,
    check(now) {
      const ms = listened(now);
      let passed = 0;
      while (next < list.length && ms >= list[next] * 60000) {
        passed = list[next];
        next += 1;
      }
      return passed;
    },
  };
}
