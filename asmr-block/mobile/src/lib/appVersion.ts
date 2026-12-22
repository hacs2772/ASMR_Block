import { SITE_URL } from '@/lib/links';

/**
 * 앱 버전 안내 (서버 GET /app/version, 관리자 페이지 "앱 버전" 탭에서 정함).
 * 지금 앱이 최소 버전보다 낮으면 업데이트 필수 화면, 최신 버전보다 낮으면 홈에 "새 버전" 띠.
 * 버전 비교는 서버 AppReleaseService.compare와 같은 규칙 (점으로 나눈 숫자를 앞에서부터, 빈 자리는 0)
 */
export type PlatformRelease = { minVersion: string; latestVersion: string; storeUrl: string | null };
export type AppVersionInfo = { android: PlatformRelease; ios: PlatformRelease };
export type VersionGate = 'ok' | 'update' | 'required';

const VERSION = /^\d{1,4}(\.\d{1,4}){0,2}$/;

/** a가 b보다 낮으면 음수, 같으면 0, 높으면 양수. 모양이 이상하면 null (그땐 안내하지 않음) */
export function compareVersions(a: string, b: string): number | null {
  if (!VERSION.test(a) || !VERSION.test(b)) return null;
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** 아이폰은 ios, 그 밖(안드로이드·웹 미리보기)은 android 안내를 씀 — 웹 미리보기는 안드로이드 앱과 같은 화면 */
export function releaseFor(info: AppVersionInfo | null | undefined, os: string): PlatformRelease | null {
  if (!info) return null;
  return (os === 'ios' ? info.ios : info.android) ?? null;
}

/** 지금 버전을 모르거나 안내를 못 받았으면 늘 ok (앱을 막지 않음) */
export function versionGate(current: string | null | undefined, release: PlatformRelease | null | undefined): VersionGate {
  if (!current || !release) return 'ok';
  const min = compareVersions(current, release.minVersion);
  if (min !== null && min < 0) return 'required';
  const latest = compareVersions(current, release.latestVersion);
  return latest !== null && latest < 0 ? 'update' : 'ok';
}

/** 홈 "새 버전" 띠: 그 최신 버전을 닫은 적이 없을 때만 */
export function showUpdateBanner(gate: VersionGate, release: PlatformRelease | null | undefined, dismissed: string | null): boolean {
  return gate === 'update' && !!release && dismissed !== release.latestVersion;
}

/** 업데이트 버튼이 여는 곳: 스토어 주소 (아이폰은 앱을 등록하기 전엔 없어서 웹사이트) */
export function storeLink(release: PlatformRelease | null | undefined): string {
  return release?.storeUrl || SITE_URL;
}
