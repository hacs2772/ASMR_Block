/** 듣다가 인터넷이 끊겼을 때 (와이파이 끊김 · 서버를 다시 켜는 동안): 언제 다시 해 보고 언제 그만둘지 (웹 lib/reconnect.js와 같음) */

/** 이만큼 소리가 한 칸도 안 나아가면 끊긴 것으로 봄 */
export const STALLED_MS = 20 * 1000;
/** 이만큼 다시 이어지지 않으면 멈춰 둠 (한참 뒤에 갑자기 소리가 나서 깨지 않게) */
export const GIVE_UP_MS = 15 * 60 * 1000;

/** n번째(0부터) 다시 해 보기 전에 기다릴 시간: 2초, 4초, 8초… 길어도 30초 */
export const retryDelay = (n: number): number => Math.min(30, 2 * 2 ** Math.min(n, 5)) * 1000;

export const shouldGiveUp = (lostSince: number, now: number): boolean => now - lostSince >= GIVE_UP_MS;
