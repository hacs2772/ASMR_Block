/** 웹 미리보기: 구글 광고 없음 (AdMob은 휴대폰 앱에서만). lib/adMob.ts와 같은 모양 */
export type Gma = never;

export function adsAvailable(): boolean {
  return false;
}

export function prepareAds(): Promise<Gma | null> {
  return Promise.resolve(null);
}

export function adPrivacyRequired(): boolean {
  return false;
}

export async function openAdPrivacy(): Promise<void> {}
