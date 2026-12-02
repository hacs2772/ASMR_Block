import i18n from '@/locales';
import { formatDuration, formatMinutes } from '@/lib/format';

describe('길이 글자', () => {
  afterEach(() => i18n.changeLanguage('ko'));

  it('분·시간', () => {
    expect(formatMinutes(18 * 60)).toBe('18분');
    expect(formatMinutes(65 * 60)).toBe('1시간 5분');
    expect(formatMinutes(120 * 60)).toBe('2시간');
    expect(formatDuration(185)).toBe('3:05');
  });

  it('1분이 안 되는 조합은 "0분"이 아니라 초로', async () => {
    expect(formatMinutes(15)).toBe('15초');
    expect(formatMinutes(0.4)).toBe('1초');
    expect(formatMinutes(45)).toBe('45초');
    expect(formatMinutes(59.7)).toBe('1분');
    expect(formatMinutes(0)).toBe('0분');
    await i18n.changeLanguage('en');
    expect(formatMinutes(15)).not.toContain('0 min');
  });
});
