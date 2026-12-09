import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { notificationApi, pushApi } from '@/api/endpoints';
import { notificationRoute, parsePushPref, PUSH_OFF, PUSH_PREF, PUSH_TOKEN_PATTERN, pushTarget, serializePushPref, type PushPref } from '@/lib/push';
import { getPref, setPref } from '@/lib/prefs';
import i18n from '@/locales';

/**
 * 휴대폰 알림 (서버 푸시, V30 · Expo Push). 알림함 소식을 휴대폰에도 조용히 띄움 (소리·진동 없음).
 * 켠 사람만 알림 모듈을 불러옴 (Expo Go 안드로이드는 불러오기만 해도 경고를 띄워서, lib/bedtimeNotice.ts와 같음).
 * 설치용 앱(EAS 빌드, app.json extra.eas.projectId)에서만 토큰을 받을 수 있음
 */
const CHANNEL = 'alerts';

type Notifications = typeof import('expo-notifications');
let loaded: Promise<Notifications> | null = null;
const load = () => (loaded ??= import('expo-notifications'));

function projectId(): string | null {
  const id = Constants.easConfig?.projectId ?? (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  return typeof id === 'string' && id ? id : null;
}

/** ok = 켤 수 있음 · web = 웹 미리보기 · expoGo = 개발용 Expo Go · noProject = 아직 설치용 앱을 만든 적 없음 */
export type PushSupport = 'ok' | 'web' | 'expoGo' | 'noProject';

export function pushSupport(): PushSupport {
  if (Platform.OS === 'web') return 'web';
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return 'expoGo';
  if (!projectId()) return 'noProject';
  return 'ok';
}

export async function getPushPref(): Promise<PushPref> {
  return parsePushPref(await getPref(PUSH_PREF));
}

const savePref = (p: PushPref) => setPref(PUSH_PREF, serializePushPref(p));

/** ok = 켜짐 · denied = 알림을 허락하지 않음 · unsupported = 이 앱에선 못 켬 · failed = 토큰·서버 실패 */
export type PushResult = 'ok' | 'denied' | 'unsupported' | 'failed';

/** 토큰을 받아 서버에 올림. ask = 허락을 물어봐도 되는지 (켤 때만, 앱을 켤 때는 묻지 않음) */
async function register(ask: boolean): Promise<PushResult> {
  if (pushSupport() !== 'ok') return 'unsupported';
  const N = await load();
  const current = await N.getPermissionsAsync();
  const granted = current.granted || (ask && current.canAskAgain && (await N.requestPermissionsAsync()).granted);
  if (!granted) return 'denied';
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync(CHANNEL, {
      name: i18n.t('push.channel'),
      importance: N.AndroidImportance.DEFAULT,
      sound: null,
      enableVibrate: false,
      vibrationPattern: null,
    });
  }
  try {
    const { data: token } = await N.getExpoPushTokenAsync({ projectId: projectId() ?? undefined });
    if (!PUSH_TOKEN_PATTERN.test(token)) return 'failed';
    const before = await getPushPref();
    if (before.token && before.token !== token) await pushApi.unregister(before.token).catch(() => {});
    await pushApi.register(token, Platform.OS === 'ios' ? 'ios' : 'android');
    await savePref({ on: true, token });
    void listenPushTaps();
    return 'ok';
  } catch {
    return 'failed';
  }
}

/** 알림 화면 스위치를 켰을 때 */
export function enablePush(): Promise<PushResult> {
  return register(true);
}

/** 스위치를 껐을 때 · 로그아웃할 때 (로그인이 풀리기 전에 서버에서 이 기기 토큰을 지움) */
export async function disablePush(): Promise<void> {
  const pref = await getPushPref();
  if (pref.token) await pushApi.unregister(pref.token).catch(() => {});
  await savePref(PUSH_OFF);
}

/** 탈퇴한 뒤: 서버는 이미 지웠으니 이 기기 설정만 끔 */
export async function forgetPush(): Promise<void> {
  await savePref(PUSH_OFF);
}

/**
 * 로그인한 채로 앱을 켤 때: 켜 둔 사람만 토큰을 다시 올림 (토큰이 바뀌었을 수도 있어서).
 * 휴대폰 설정에서 알림을 막았으면 스위치도 끔
 */
export async function refreshPush(): Promise<void> {
  const pref = await getPushPref();
  if (!pref.on) return;
  const result = await register(false);
  if (result === 'denied' || result === 'unsupported') await disablePush();
}

let listening = false;
let currentId: () => number | null | undefined = () => null;

/**
 * 휴대폰 알림을 누르면 그 소식의 화면으로 (알림 화면 목록을 누른 것과 같음) + 읽음 표시.
 * myId = 내 크리에이터 페이지로 가는 알림에 씀. 켜 둔 사람만, 여러 번 불러도 한 번만 연결
 */
export async function listenPushTaps(myId?: () => number | null | undefined): Promise<void> {
  if (myId) currentId = myId;
  if (pushSupport() !== 'ok' || listening) return;
  if (!(await getPushPref()).on) return;
  listening = true;
  const N = await load();
  // 앱을 보고 있을 때도 위에 살짝 (소리 없이). 잘 시간 알림과 같은 설정
  N.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  const open = (data: unknown): boolean => {
    const parsed = pushTarget(data);
    if (!parsed) return false;
    if (parsed.notificationId) void notificationApi.read([parsed.notificationId]).catch(() => {});
    const route = notificationRoute(parsed.target, currentId());
    if (!route) router.push('/notifications');
    else if (route.navigate) router.navigate(route.href);
    else router.push(route.href);
    return true;
  };
  const last = await N.getLastNotificationResponseAsync();
  if (last && open(last.notification.request.content.data)) await N.clearLastNotificationResponseAsync();
  N.addNotificationResponseReceivedListener((r) => { open(r.notification.request.content.data); });
}
