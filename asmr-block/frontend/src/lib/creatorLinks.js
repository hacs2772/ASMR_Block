/**
 * 크리에이터 링크 (V28): 주소 → 종류(아이콘)·보여 줄 이름. 앱 lib/creatorLinks.ts와 같은 규칙.
 * 이름은 브랜드 이름 그대로(번역 안 함), 모르는 곳은 주소의 도메인
 */
const KINDS = [
  ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  ['instagram', /(^|\.)instagram\.com$/, 'Instagram'],
  ['tiktok', /(^|\.)tiktok\.com$/, 'TikTok'],
  ['x', /(^|\.)(x\.com|twitter\.com)$/, 'X'],
  ['soundcloud', /(^|\.)soundcloud\.com$/, 'SoundCloud'],
];

export const MAX_LINKS = 3;
export const BIO_MAX = 100;

/** { kind: youtube|instagram|tiktok|x|soundcloud|link, label } (주소가 이상하면 null) */
export function linkInfo(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
  const found = KINDS.find(([, re]) => re.test(host));
  return found ? { kind: found[0], label: found[2] } : { kind: 'link', label: host };
}

/** 입력 칸 3개 (모자라면 빈 칸) */
export function linkSlots(links) {
  const list = (links || []).slice(0, MAX_LINKS);
  return [...list, ...Array(MAX_LINKS - list.length).fill('')];
}
