import { minutesLabel } from '@/lib/labels';

/** 수면 타이머: 끝나기 전 FADE_MS 동안 볼륨을 서서히 줄이고, 끝나면 멈춤 */
export const FADE_MS = 30_000;

/** 수면 타이머 선택지(분). 밤새 듣는 사람을 위해 8시간까지 */
export const SLEEP_OPTIONS_MIN = [15, 30, 60, 120, 240, 480] as const;

/** "15분" · "2시간" (영어 "15 min" · "2 hr") */
export const sleepOptionLabel = (minutes: number): string => minutesLabel(minutes);

/** 남은 시간(ms)에 따른 볼륨 (0 ~ baseVolume) */
export function sleepTimerVolume(remainingMs: number, baseVolume = 1, fadeMs = FADE_MS): number {
  if (remainingMs <= 0) return 0;
  if (remainingMs >= fadeMs) return baseVolume;
  return Math.round(baseVolume * (remainingMs / fadeMs) * 1000) / 1000;
}

/**
 * 타이머 시각이 지났을 때: 'stop' = 재생을 멈춤 · 'stale' = 멈춰 둔 사이 지난 옛 타이머인데 그 뒤에 새로 튼 것(어젯밤 것) → 멈추지 말고 새로 시작.
 * 아직이면 'run'. playStartedAt = 지금 재생을 시작한 시각 (멈춰 있으면 null)
 */
export function timerState(endsAt: number, now: number, playStartedAt: number | null): 'run' | 'stop' | 'stale' {
  if (now < endsAt) return 'run';
  return playStartedAt !== null && playStartedAt >= endsAt ? 'stale' : 'stop';
}

/** 끝까지 다 들어서 끝에 멈춰 있는지 (휴대폰은 끝에서 재생을 눌러도 처음으로 안 돌아가서, 처음으로 옮기고 틀어야 함) */
export const isAtEnd = (current: number, duration: number): boolean => duration > 0 && current >= duration - 0.5;

/** "12:05 남음" 표시용 */
export function formatRemaining(remainingMs: number): string {
  const total = Math.max(0, Math.ceil(remainingMs / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = s.toString().padStart(2, '0');
  return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
