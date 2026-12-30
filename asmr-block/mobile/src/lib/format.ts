import i18n from '@/locales';

/** 초 → "3:05" / "1:02:03" */
export function formatDuration(totalSeconds: number | null | undefined): string {
  const seconds = Math.max(0, Math.floor(totalSeconds ?? 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const ss = s.toString().padStart(2, '0');
  return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** 초 → "18분" / "1시간 5분" (영어 "18 min" / "1 hr 5 min") */
export function formatMinutes(totalSeconds: number): string {
  if (!(totalSeconds > 0)) return i18n.t('time.minutes', { count: 0 });
  // 1분이 안 되는 짧은 조합은 "0분" 대신 초로 (웹 formatLength와 같게)
  if (totalSeconds < 59.5) return i18n.t('time.seconds', { count: Math.max(1, Math.round(totalSeconds)) });
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return i18n.t('time.minutes', { count: minutes });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = i18n.t('time.hours', { count: h });
  return m === 0 ? hours : `${hours} ${i18n.t('time.minutes', { count: m })}`;
}

/** "블록 15개 · 팔로워 0명"처럼 짧은 사실을 이은 글: 사이에서만 줄이 바뀌고 한 사실은 갈라지지 않게 (웹 lib/blocks.js와 같음) */
export const keepFacts = (text: string): string => text.split(/( · |, )/).map((part, i) => (i % 2 ? part : part.replace(/ /g, '\u00A0'))).join('');
