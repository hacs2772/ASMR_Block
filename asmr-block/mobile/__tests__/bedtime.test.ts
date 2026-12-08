import i18n from '@/locales';
import { DEFAULT_BEDTIME, formatBedtime, parseBedtime, serializeBedtime, shiftBedtime } from '@/lib/bedtime';

describe('잘 시간 알림 계산', () => {
  afterEach(() => i18n.changeLanguage('ko'));

  it('저장한 글을 읽고, 깨졌거나 없으면 기본값 (꺼짐, 밤 10시 30분)', () => {
    expect(parseBedtime(null)).toEqual(DEFAULT_BEDTIME);
    expect(parseBedtime('{oops')).toEqual(DEFAULT_BEDTIME);
    expect(parseBedtime(serializeBedtime({ on: true, hour: 23, minute: 15 }))).toEqual({ on: true, hour: 23, minute: 15 });
    // 이상한 값은 그 칸만 기본값
    expect(parseBedtime('{"on":"yes","hour":25,"minute":7.5}')).toEqual({ on: false, hour: 22, minute: 30 });
  });

  it('15분씩 옮기고 자정을 넘으면 돌아감', () => {
    expect(shiftBedtime({ on: true, hour: 22, minute: 30 }, 15)).toEqual({ on: true, hour: 22, minute: 45 });
    expect(shiftBedtime({ on: true, hour: 23, minute: 45 }, 15)).toEqual({ on: true, hour: 0, minute: 0 });
    expect(shiftBedtime({ on: false, hour: 0, minute: 0 }, -15)).toEqual({ on: false, hour: 23, minute: 45 });
    // 15분 칸에 안 맞던 시각은 가까운 칸으로
    expect(shiftBedtime({ on: true, hour: 21, minute: 7 }, 15)).toEqual({ on: true, hour: 21, minute: 15 });
  });

  it('화면 시각: 한국어 "오후 10:30", 영어 "10:30 PM", 자정·정오는 12시', async () => {
    expect(formatBedtime(22, 30)).toBe('오후 10:30');
    expect(formatBedtime(0, 5)).toBe('오전 12:05');
    await i18n.changeLanguage('en');
    expect(formatBedtime(22, 30)).toBe('10:30 PM');
    expect(formatBedtime(12, 0)).toBe('12:00 PM');
  });
});
