import type { AdsConfig } from '@/api/types';

/**
 * 홈 광고 자리에 무엇을 보여 줄지 (구글 AdMob). 계산만 (jest __tests__/ads.test.ts), 광고 모듈은 lib/adMob.ts.
 * 서버가 꺼 두면(기본) 우리 안내만. 개발 중이거나 서버가 시험 모드면 구글 시험 광고 (내 광고를 내가 누르면 계정이 막힘)
 */

/** AdMob 광고 단위 id 모양 (앱 id `ca-app-pub-…~…`는 안 됨). 서버 AdsService.UNIT과 같음 */
export const AD_UNIT_PATTERN = /^ca-app-pub-[0-9]{10,20}\/[0-9]{6,20}$/;

/** test = 구글 시험 광고 · unit = 진짜 광고 단위 */
export type BannerChoice = { test: true } | { test: false; unit: string };

/** null = 구글 광고 없음 (우리 안내만 보여 줌) */
export function bannerChoice(config: AdsConfig | null | undefined, os: string, dev: boolean): BannerChoice | null {
  if (!config?.enabled) return null;
  if (os !== 'android' && os !== 'ios') return null;
  if (config.test || dev) return { test: true };
  const unit = (os === 'android' ? config.androidBanner : config.iosBanner)?.trim();
  return unit && AD_UNIT_PATTERN.test(unit) ? { test: false, unit } : null;
}
