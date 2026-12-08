import i18n from '../locales';

/**
 * 팅글 (V26, 앱 lib/tingleTest.ts와 같은 계산).
 * 팅글 찾기 답 = { 코드: 2 팅글 와요 | 1 괜찮아요 | 0 별로예요 }
 */
export const TEST_SECONDS = 10;
export const MAX_RESULT = 3;
export const SCORE = { YES: 2, OKAY: 1, NO: 0 };

const CODE = /^[a-z0-9_.-]{1,40}$/;

/** 그 점수를 받은 트리거 코드, 테스트 순서대로 */
const codesWith = (items, answers, score) => items.map((i) => i.code).filter((c) => answers[c] === score);

/** 결과로 보여 줄 트리거: "팅글 와요"가 있으면 그것, 없으면 "괜찮아요" (앞에서 3개). 다 별로면 빈 목록 */
export function resultCodes(items, answers) {
  const yes = codesWith(items, answers, SCORE.YES);
  return (yes.length ? yes : codesWith(items, answers, SCORE.OKAY)).slice(0, MAX_RESULT);
}

/** 결과 아래 작게 보여 줄 "괜찮았던 소리" ("팅글 와요"가 있을 때만) */
export function okayCodes(items, answers) {
  return codesWith(items, answers, SCORE.YES).length ? codesWith(items, answers, SCORE.OKAY).slice(0, MAX_RESULT) : [];
}

/** 서버에 저장할 답 [{ code, score }] (답한 것만) */
export function answerList(items, answers) {
  return items.filter((i) => answers[i.code] != null).map((i) => ({ code: i.code, score: answers[i.code] }));
}

/** 공유 링크 ?r=rain,tap → 코드 목록 (모양이 맞는 것만, 겹치면 하나, 3개까지) */
export function parseResult(raw) {
  if (!raw) return [];
  const codes = String(raw).split(',').map((s) => s.trim().toLowerCase()).filter((c) => CODE.test(c));
  return [...new Set(codes)].slice(0, MAX_RESULT);
}

/** 테스트에 걸리는 시간 (분, 하나에 10초 + 고르는 시간) */
export function testMinutes(count) {
  return Math.max(1, Math.ceil((count * (TEST_SECONDS + 4)) / 60));
}

/** 나의 팅글 유형 이름: 첫째 트리거로 (사전에 없으면 "{이름}형") */
export function typeName(code, name) {
  const key = `tingleTest.types.${code}`;
  return i18n.exists(key) ? i18n.t(key) : i18n.t('tingleTest.typeOf', { name: name || code });
}

/** 펼친 줄: 반복까지 [시작초, 길이, 블록] */
function spread(items, startOf) {
  let t = 0;
  return (items || []).flatMap((it) => {
    const base = startOf ? (it.startSeconds || 0) : t;
    const out = Array.from({ length: Math.max(1, it.repeat || 1) }, (_, n) => ({ start: base + n * it.duration, length: it.duration, item: it }));
    if (!startOf) t += it.duration * Math.max(1, it.repeat || 1);
    return out;
  });
}

/**
 * 듣는 화면에서 seconds초에 나오는 블록 (첫째 줄 + 둘째 줄, 겹치면 하나).
 * 완성본은 한 바퀴를 되풀이하니 한 바퀴 길이로 나눈 나머지로 찾음 → [{ blockId, title }]
 */
export function blocksPlayingAt(combo, seconds) {
  const cycle = Math.max(1, combo?.totalDuration || 0);
  const at = ((seconds % cycle) + cycle) % cycle;
  const hit = (e) => at >= e.start && at < e.start + e.length;
  const found = [
    spread(combo?.main?.items, false).find(hit),
    spread(combo?.mix?.items, true).find(hit),
  ].filter(Boolean).map((e) => ({ blockId: e.item.blockId, title: e.item.title }));
  return found.filter((b, i) => b.blockId != null && found.findIndex((x) => x.blockId === b.blockId) === i);
}

/** 트리거 이름 잇기: "빗소리, 탭핑·타건" / "rain, tapping and whispers" (이름 안에 ·가 있어서 쉼표로, 영어는 문장 안이라 작은 글자로. 서버 공유 글과 같음) */
export function joinNames(names, lang = i18n.language) {
  const list = (names || []).filter(Boolean);
  if (lang !== 'en') return list.join(', ');
  const lower = list.map((n) => n.toLowerCase());
  if (lower.length <= 1) return lower.join('');
  return `${lower.slice(0, -1).join(', ')} and ${lower[lower.length - 1]}`;
}
