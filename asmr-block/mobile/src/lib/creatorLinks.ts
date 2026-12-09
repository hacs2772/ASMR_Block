/**
 * 크리에이터 링크 (V28): 주소 → 종류(아이콘)·보여 줄 이름. 웹 lib/creatorLinks.js와 같은 규칙.
 * 이름은 브랜드 이름 그대로(번역 안 함), 모르는 곳은 주소의 도메인
 */
export type LinkKind = 'youtube' | 'instagram' | 'tiktok' | 'x' | 'soundcloud' | 'link';

const KINDS: [LinkKind, RegExp, string][] = [
  ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  ['instagram', /(^|\.)instagram\.com$/, 'Instagram'],
  ['tiktok', /(^|\.)tiktok\.com$/, 'TikTok'],
  ['x', /(^|\.)(x\.com|twitter\.com)$/, 'X'],
  ['soundcloud', /(^|\.)soundcloud\.com$/, 'SoundCloud'],
];

export const MAX_LINKS = 3;
export const BIO_MAX = 100;

/** 주소의 호스트 (URL 클래스 없이도 되게 직접 자름) */
function hostOf(url: string): string | null {
  const m = /^https?:\/\/([^/?#:@\s]+)(?::\d+)?(?:[/?#]|$)/i.exec(url.trim());
  return m ? m[1].toLowerCase().replace(/^www\./, '') : null;
}

/** { kind, label } (주소가 이상하면 null) */
export function linkInfo(url: string): { kind: LinkKind; label: string } | null {
  const host = hostOf(url);
  if (!host) return null;
  const found = KINDS.find(([, re]) => re.test(host));
  return found ? { kind: found[0], label: found[2] } : { kind: 'link', label: host };
}

/** 입력 칸에 적은 것 (https:// 없이 적어도) → 종류 */
export function typedLinkKind(value: string): LinkKind {
  const v = value.trim();
  if (!v) return 'link';
  return linkInfo(/^https?:\/\//i.test(v) ? v : `https://${v}`)?.kind ?? 'link';
}

/** 입력 칸 3개 (모자라면 빈 칸) */
export function linkSlots(links: string[] | null | undefined): string[] {
  const list = (links ?? []).slice(0, MAX_LINKS);
  return [...list, ...Array<string>(MAX_LINKS - list.length).fill('')];
}

/** 종류 → Ionicons 이름 (모르는 곳은 고리 모양) */
export const LINK_ICONS: Record<LinkKind, 'logo-youtube' | 'logo-instagram' | 'logo-tiktok' | 'logo-soundcloud' | 'logo-x' | 'link-outline'> = {
  youtube: 'logo-youtube',
  instagram: 'logo-instagram',
  tiktok: 'logo-tiktok',
  soundcloud: 'logo-soundcloud',
  x: 'logo-x',
  link: 'link-outline',
};
