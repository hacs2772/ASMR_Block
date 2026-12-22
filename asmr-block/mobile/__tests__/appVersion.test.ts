import { compareVersions, releaseFor, showUpdateBanner, storeLink, versionGate, type AppVersionInfo } from '@/lib/appVersion';

const rel = (minVersion: string, latestVersion: string, storeUrl: string | null = null) => ({ minVersion, latestVersion, storeUrl });

describe('앱 버전 안내', () => {
  it('버전은 숫자로 비교 (1.10 > 1.9, 1.2 == 1.2.0), 모양이 이상하면 null (서버 AppReleaseService와 같은 규칙)', () => {
    expect(compareVersions('1.10', '1.9')).toBeGreaterThan(0);
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('0.1.0', '0.2')).toBeLessThan(0);
    expect(compareVersions('2', '1.99.99')).toBeGreaterThan(0);
    expect(compareVersions('v1.0', '1.0')).toBeNull();
    expect(compareVersions('1.0.0-beta', '1.0')).toBeNull();
    expect(compareVersions('1.2.3.4', '1.0')).toBeNull();
  });

  it('최소 버전보다 낮으면 required, 최신 버전보다 낮으면 update, 같거나 높으면 ok', () => {
    expect(versionGate('0.1.0', rel('0.2.0', '0.3.0'))).toBe('required');
    expect(versionGate('0.2.0', rel('0.2.0', '0.3.0'))).toBe('update');
    expect(versionGate('0.3.0', rel('0.2.0', '0.3.0'))).toBe('ok');
    expect(versionGate('1.0.0', rel('0.0.0', '0.0.0'))).toBe('ok');
  });

  it('지금 버전을 모르거나 안내를 못 받았거나 값이 이상하면 앱을 막지 않음', () => {
    expect(versionGate(null, rel('9.0', '9.0'))).toBe('ok');
    expect(versionGate('0.1.0', null)).toBe('ok');
    expect(versionGate('0.1.0', rel('nine', 'ten'))).toBe('ok');
    expect(versionGate('dev', rel('9.0', '9.0'))).toBe('ok');
  });

  it('아이폰은 ios, 안드로이드·웹 미리보기는 android 안내', () => {
    const info: AppVersionInfo = { android: rel('1.0', '1.1'), ios: rel('2.0', '2.1') };
    expect(releaseFor(info, 'ios')?.minVersion).toBe('2.0');
    expect(releaseFor(info, 'android')?.minVersion).toBe('1.0');
    expect(releaseFor(info, 'web')?.minVersion).toBe('1.0');
    expect(releaseFor(undefined, 'ios')).toBeNull();
  });

  it('새 버전 띠는 update일 때, 닫은 버전이 아닐 때만', () => {
    const r = rel('0.0.0', '0.3.0');
    expect(showUpdateBanner('update', r, null)).toBe(true);
    expect(showUpdateBanner('update', r, '0.2.0')).toBe(true);
    expect(showUpdateBanner('update', r, '0.3.0')).toBe(false);
    expect(showUpdateBanner('ok', r, null)).toBe(false);
    expect(showUpdateBanner('required', r, null)).toBe(false);
  });

  it('업데이트 버튼은 스토어 주소, 없으면 웹사이트', () => {
    expect(storeLink(rel('1', '1', 'https://apps.apple.com/app/id1'))).toBe('https://apps.apple.com/app/id1');
    expect(storeLink(rel('1', '1', null))).toBe('https://asmrblock.com');
    expect(storeLink(null)).toBe('https://asmrblock.com');
  });
});
