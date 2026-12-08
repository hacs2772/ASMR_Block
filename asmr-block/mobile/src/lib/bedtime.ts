import i18n from '@/locales';

/**
 * 잘 시간 알림 (앱만, 휴대폰 안에서 매일 같은 시각에 울리는 알림). 서버에는 아무것도 안 보냄.
 * 여기는 계산만 (jest __tests__/bedtime.test.ts), 알림 예약은 lib/bedtimeNotice.ts
 */
export type Bedtime = { on: boolean; hour: number; minute: number };

export const BEDTIME_PREF = 'asmr.bedtime.v1';
export const DEFAULT_BEDTIME: Bedtime = { on: false, hour: 22, minute: 30 };
/** +/- 버튼 한 번 = 15분 */
export const BEDTIME_STEP = 15;
/** 알림 data.kind (누르면 최근 조합을 틀어 줌) */
export const BEDTIME_KIND = 'bedtime';

const clampInt = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max ? n : fallback;

/** 저장해 둔 글 → 설정 (깨졌거나 없으면 기본값: 꺼짐, 밤 10시 30분) */
export function parseBedtime(raw: string | null | undefined): Bedtime {
  if (!raw) return { ...DEFAULT_BEDTIME };
  try {
    const v = JSON.parse(raw) as Partial<Bedtime>;
    return {
      on: v.on === true,
      hour: clampInt(v.hour, 0, 23, DEFAULT_BEDTIME.hour),
      minute: clampInt(v.minute, 0, 59, DEFAULT_BEDTIME.minute),
    };
  } catch {
    return { ...DEFAULT_BEDTIME };
  }
}

export const serializeBedtime = (b: Bedtime) => JSON.stringify({ on: b.on, hour: b.hour, minute: b.minute });

/** 시각을 몇 분 옮기기 (자정을 넘으면 돌아감, 15분 단위로 맞춤) */
export function shiftBedtime(b: Bedtime, minutes: number): Bedtime {
  const day = 24 * 60;
  const total = (((b.hour * 60 + b.minute + minutes) % day) + day) % day;
  const snapped = (Math.round(total / BEDTIME_STEP) * BEDTIME_STEP) % day;
  return { ...b, hour: Math.floor(snapped / 60), minute: snapped % 60 };
}

/** 화면에 보일 시각 (지금 언어): 한국어 "오후 10:30", 영어 "10:30 PM" (사전 bedtime.clock·am·pm) */
export function formatBedtime(hour: number, minute: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const time = `${h12}:${String(minute).padStart(2, '0')}`;
  return i18n.t('bedtime.clock', { time, period: i18n.t(hour < 12 ? 'bedtime.am' : 'bedtime.pm') });
}
