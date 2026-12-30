import i18n from '@/locales';
import { formatDuration, formatMinutes, keepFacts } from '@/lib/format';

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

test('이어 쓴 사실은 사이에서만 줄이 바뀜 (웹 lib/blocks.js와 같음)', () => {
  expect(keepFacts('블록 15개 · 팔로워 0명')).toBe('블록\u00A015개 · 팔로워\u00A00명');
  expect(keepFacts('한 바퀴 17분, 1시간 반복')).toBe('한\u00A0바퀴\u00A017분, 1시간\u00A0반복');
});
