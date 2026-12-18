import { AD_UNIT_PATTERN, bannerChoice } from '@/lib/ads';
import ko from '@/locales/ko.json';
import en from '@/locales/en.json';
import appJson from '../app.json';

const live = { enabled: true, test: false, androidBanner: 'ca-app-pub-1234567890123456/1234567890', iosBanner: 'ca-app-pub-1234567890123456/9876543210' };

describe('홈 광고 자리 (구글 AdMob, 서버 AdsService와 같은 규칙)', () => {
  it('서버가 꺼 두면(기본) 개발 중이어도 우리 안내만', () => {
    expect(bannerChoice({ enabled: false, test: false }, 'android', true)).toBeNull();
    expect(bannerChoice(undefined, 'ios', false)).toBeNull();
    expect(bannerChoice(null, 'ios', false)).toBeNull();
  });

  it('시험 모드거나 개발 중이면 구글 시험 광고 (내 광고를 내가 누르지 않게)', () => {
    expect(bannerChoice({ enabled: true, test: true }, 'android', false)).toEqual({ test: true });
    expect(bannerChoice(live, 'ios', true)).toEqual({ test: true });
  });

  it('진짜 광고는 그 휴대폰의 광고 단위, 모양이 이상하면 안 띄움', () => {
    expect(bannerChoice(live, 'android', false)).toEqual({ test: false, unit: live.androidBanner });
    expect(bannerChoice(live, 'ios', false)).toEqual({ test: false, unit: live.iosBanner });
    expect(bannerChoice({ ...live, androidBanner: '  ' + live.androidBanner + ' ' }, 'android', false)).toEqual({ test: false, unit: live.androidBanner });
    expect(bannerChoice({ ...live, iosBanner: null }, 'ios', false)).toBeNull();
    expect(bannerChoice({ ...live, androidBanner: 'ca-app-pub-1234567890123456~1234567890' }, 'android', false)).toBeNull();
    expect(bannerChoice(live, 'web', false)).toBeNull();
    expect(bannerChoice({ enabled: true, test: true }, 'web', true)).toBeNull();
  });

  it('광고 단위 모양: 앱 id(~)·다른 글자는 안 됨', () => {
    expect(AD_UNIT_PATTERN.test('ca-app-pub-3940256099942544/9214589741')).toBe(true);
    expect(AD_UNIT_PATTERN.test('ca-app-pub-3940256099942544~3347511713')).toBe(false);
    expect(AD_UNIT_PATTERN.test('pub-3940256099942544')).toBe(false);
    expect(AD_UNIT_PATTERN.test('ca-app-pub-3940256099942544/9214589741\nx')).toBe(false);
  });

  it('사전·앱 설정: 광고 개인정보 버튼 글, 구글 시험 앱 id인 동안은 광고 ID 권한을 막아 둠 (docs/ads_guide.md)', () => {
    expect(ko.ads.privacy).toBeTruthy();
    expect(en.ads.privacy).toBeTruthy();
    const plugin = appJson.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'react-native-google-mobile-ads') as [string, Record<string, unknown>] | undefined;
    expect(plugin).toBeDefined();
    const androidAppId = String(plugin![1].androidAppId);
    expect(androidAppId).toMatch(/^ca-app-pub-[0-9]+~[0-9]+$/);
    expect(String(plugin![1].iosAppId)).toMatch(/^ca-app-pub-[0-9]+~[0-9]+$/);
    if (androidAppId.startsWith('ca-app-pub-3940256099942544~')) {
      expect(appJson.expo.android.blockedPermissions).toContain('com.google.android.gms.permission.AD_ID');
    }
  });
});
