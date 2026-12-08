import { readFileSync } from 'fs';
import { join } from 'path';
import i18n from '@/locales';
import { answerList, blocksPlayingAt, joinNames, okayCodes, parseResult, resultCodes, testMinutes, typeName } from '@/lib/tingleTest';
import ko from '@/locales/ko.json';
import en from '@/locales/en.json';

const items = ['tap', 'crinkle', 'whisper', 'rain', 'noise'].map((code) => ({ code, name: code }));

describe('팅글 찾기 (웹 lib/tingle.js와 같은 계산)', () => {
  it('팅글 와요가 있으면 그것만 결과로, 없으면 괜찮아요 (테스트 순서, 3개까지)', () => {
    const answers = { tap: 1, crinkle: 2, whisper: 0, rain: 2, noise: 2 };
    expect(resultCodes(items, answers)).toEqual(['crinkle', 'rain', 'noise']);
    expect(okayCodes(items, answers)).toEqual(['tap']);
    expect(resultCodes(items, { tap: 1, rain: 1, whisper: 0 })).toEqual(['tap', 'rain']);
    expect(okayCodes(items, { tap: 1 })).toEqual([]);
    expect(resultCodes(items, { tap: 0, rain: 0 })).toEqual([]);
  });

  it('저장할 답은 답한 것만', () => {
    expect(answerList(items, { rain: 2, tap: 0 })).toEqual([{ code: 'tap', score: 0 }, { code: 'rain', score: 2 }]);
  });

  it('공유 링크 결과는 모양이 맞는 코드만 3개까지', () => {
    expect(parseResult('rain,TAP,,rain,<x>,noise,whisper')).toEqual(['rain', 'tap', 'noise']);
    expect(parseResult(['tap'])).toEqual(['tap']);
    expect(parseResult(undefined)).toEqual([]);
  });

  it('걸리는 시간과 이름 잇기', () => {
    expect(testMinutes(10)).toBe(3);
    expect(testMinutes(1)).toBe(1);
    expect(joinNames(['빗소리', '탭핑·타건'], 'ko')).toBe('빗소리, 탭핑·타건');
    expect(joinNames(['Rain', 'Tapping', 'Whisper'], 'en')).toBe('rain, tapping and whisper');
  });

  it('팅글 유형 이름: 사전에 없으면 "{이름}형"', async () => {
    await i18n.changeLanguage('ko');
    expect(typeName('rain', '빗소리')).toBe('빗소리형');
    expect(typeName('newgroup', '새 소리')).toBe('새 소리형');
  });

  it('사전의 tingleTest·tingleMark·follow 글은 웹과 글자까지 같음', () => {
    const web = (lang: string) => JSON.parse(readFileSync(join(__dirname, `../../frontend/src/locales/${lang}.json`), 'utf8'));
    for (const section of ['tingleTest', 'tingleMark', 'follow']) {
      expect((ko as Record<string, unknown>)[section]).toEqual(web('ko')[section]);
      expect((en as Record<string, unknown>)[section]).toEqual(web('en')[section]);
    }
  });
});

describe('지금 나오는 블록', () => {
  const combo = {
    totalDuration: 300,
    main: { items: [{ blockId: 1, title: 'A', duration: 60, repeat: 2 }, { blockId: 2, title: 'B', duration: 180, repeat: 1 }] },
    mix: { items: [{ blockId: 3, title: 'C', duration: 50, repeat: 2, startSeconds: 100 }, { blockId: 1, title: 'A', duration: 60, repeat: 1, startSeconds: 230 }] },
  };
  it('첫째 줄 + 둘째 줄, 한 바퀴를 넘으면 나머지로', () => {
    expect(blocksPlayingAt(combo, 30).map((b) => b.blockId)).toEqual([1]);
    expect(blocksPlayingAt(combo, 110).map((b) => b.blockId)).toEqual([1, 3]);
    expect(blocksPlayingAt(combo, 160).map((b) => b.blockId)).toEqual([2, 3]);
    expect(blocksPlayingAt(combo, 460).map((b) => b.blockId)).toEqual([2, 3]);
    expect(blocksPlayingAt(combo, 240).map((b) => b.blockId)).toEqual([2, 1]);
  });
});
