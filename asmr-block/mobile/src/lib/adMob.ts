import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform, TurboModuleRegistry } from 'react-native';

/**
 * 구글 광고 모듈 (react-native-google-mobile-ads). 설치용 앱(EAS 빌드)에만 들어 있음:
 * 이 모듈은 불러오기만 해도 네이티브 부분을 찾다가 멈춰서, 있는지 먼저 보고 서버가 광고를 켰을 때만 import()로 불러옴.
 * 웹은 lib/adMob.web.ts (광고 없음). 순서 = 동의(유럽 동의 창 · 아이폰 추적 허락) → 광고 설정 → 시작
 */
export type Gma = typeof import('react-native-google-mobile-ads');

/** 이 앱에 구글 광고 모듈이 있는지 (Expo Go·웹 미리보기는 없음 → 우리 안내만) */
export function adsAvailable(): boolean {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return false;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return false;
  try {
    return TurboModuleRegistry.get('RNGoogleMobileAdsModule') != null && TurboModuleRegistry.get('RNGoogleMobileAdsConsentModule') != null;
  } catch {
    return false;
  }
}

let ready: Promise<Gma | null> | null = null;
let privacyRequired = false;

/** 앱을 켠 동안 한 번만. 광고를 보여 줄 수 없으면(동의 안 함·모듈 없음·오류) null → 우리 안내 */
export function prepareAds(): Promise<Gma | null> {
  ready ??= (async () => {
    if (!adsAvailable()) return null;
    try {
      const G = await import('react-native-google-mobile-ads');
      const info = await G.AdsConsent.gatherConsent().catch(() => G.AdsConsent.getConsentInfo());
      privacyRequired = info.privacyOptionsRequirementStatus === G.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
      if (!info.canRequestAds) return null;
      await G.default().setRequestConfiguration({
        maxAdContentRating: G.MaxAdContentRating.PG,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });
      await G.default().initialize();
      return G;
    } catch {
      return null;
    }
  })();
  return ready;
}

/** 유럽 등 동의를 다시 고칠 수 있어야 하는 곳이면 true (도움말에 "광고 개인정보 설정" 버튼) */
export function adPrivacyRequired(): boolean {
  return privacyRequired;
}

/** 광고 동의 다시 고르기 (구글 동의 창) */
export async function openAdPrivacy(): Promise<void> {
  if (!adsAvailable()) return;
  try {
    const G = await import('react-native-google-mobile-ads');
    await G.AdsConsent.showPrivacyOptionsForm();
  } catch {
    // 창을 못 열어도 그냥 둠 (다음에 다시 누르면 됨)
  }
}
