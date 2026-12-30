import i18n from '../locales';

/**
 * 블록 공통 규칙 (앱 mobile/src/theme.ts · lib/labels.ts와 같게)
 * - 유리 색 = 대분류(트리거 묶음), 안의 사진 = 소분류 (lib/glass.js)
 */

export const TRIGGER_COLOR = {
  tap: '#FF8A3D', scratch: '#F2B93B', crinkle: '#8CCB4E', whisper: '#FF6FA3', slime: '#B98CF5',
  cut: '#F2706B', rain: '#58A6F2', nature: '#40BF85', place: '#25BDB0', noise: '#9AA0AE',
};
export const FALLBACK_COLOR = '#9AA0AE';

/**
 * 분류 이름 (지금 언어). 한국어는 서버 이름 그대로(관리자가 바꾼 이름).
 * 영어: 서버가 영어 이름을 줬으면(V15 name_en, 관리자가 적은 것) 그것 → 아니면(언어를 바꾸기 전에 받은 한국어 등) 사전(cat.코드) → 서버 이름.
 * 묶음 이름: 블록의 category(소분류)면 groupCode(서버 블록 응답) · parentName, 묶음 자체면 code
 */
const catKey = (code) => `cat.${String(code).replace(/\./g, '__')}`;
const isEn = () => i18n.language === 'en';
const HANGUL = /[가-힣]/; // i18n-ok (한국어인지 가리는 글자 범위)
/** 영어 화면: 서버 글이 이미 영어면 그대로, 한국어면 사전 */
const englishOr = (server, key) => (server && !HANGUL.test(server) ? server : i18n.t(key, { defaultValue: server || '' }));
export const categoryName = (code, fallback) => (code && isEn() ? englishOr(fallback, catKey(code)) : fallback || '');
export const categoryLabel = (cat) => (cat ? categoryName(cat.code, cat.name) : '');
/** 휴대폰 선반처럼 좁은 칸에 쓰는 짧은 이름: "탭핑·타건" → "탭핑", "Tapping & Typing" → "Tapping" (앱 lib/labels.ts와 같음) */
export const shortName = (name) => String(name || '').split(/\s*[·&,/]\s*/)[0] || String(name || '');
/** 소분류 코드 'tap.tapping'의 앞부분 = 묶음 코드 */
const groupCodeOf = (cat) => cat.groupCode || cat.parentCode || (cat.code ? String(cat.code).split('.')[0] : null);
export const groupLabel = (cat) => (!cat ? '' : cat.parentName || cat.groupCode || cat.parentCode
  ? categoryName(groupCodeOf(cat), cat.parentName) : categoryName(cat.code, cat.name));
export const groupDescription = (group) => (group?.code && isEn()
  ? englishOr(group.description, `catDesc.${group.code}`) : group?.description || '');

/** 말소리 종류 (NONE 노토킹 / WHISPER 속삭임 / TALK 말하기) → 지금 언어 이름 */
export const TALK_TYPES = ['NONE', 'WHISPER', 'TALK'];
export const talkLabel = (type) => i18n.t(`talk.${type || 'NONE'}`);

export const colorOf = (category) => category?.color || FALLBACK_COLOR;

/** 초 → "3:20" */
export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** 초 → "34분", "1시간 5분" (영어: "34 min", "1 hr 5 min") */
export function formatLength(seconds) {
  const s = Math.round(seconds || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h ? i18n.t('time.hours', { count: h }) : '', m ? i18n.t('time.minutes', { count: m }) : '',
    !h && sec ? i18n.t('time.seconds', { count: sec }) : ''].filter(Boolean).join(' ') || i18n.t('time.minutes', { count: 0 });
}

/** 얼마나 들을까요 분 → "1시간", "30분" */
export const listenLabel = (minutes) => (minutes >= 60 ? i18n.t('time.hours', { count: minutes / 60 }) : i18n.t('time.minutes', { count: minutes }));

/** 블록 소개에서 앞의 [테스트용 합성 음원] 같은 꼬리표를 뺌 */
export const noteOf = (description) => (description || '').replace(/^\[[^\]]*\]\s*/, '');

/** 이름 안의 가운뎃점(탭핑·타건)에서 줄이 끊기지 않게 */
/** "블록 15개 · 팔로워 0명"처럼 짧은 사실을 이은 글: 사이에서만 줄이 바뀌고 한 사실은 갈라지지 않게 (앱 lib/format.ts와 같음) */
export const keepFacts = (text) => String(text ?? '').split(/( · |, )/).map((part, i) => (i % 2 ? part : part.replace(/ /g, '\u00A0'))).join('');
export const unbroken = (name) => String(name ?? '').replace(/·/g, '\u2060·\u2060');
