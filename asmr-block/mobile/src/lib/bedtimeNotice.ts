import { router } from 'expo-router';
import { Platform } from 'react-native';
import { playlistApi } from '@/api/endpoints';
import { BEDTIME_KIND, BEDTIME_PREF, parseBedtime, type Bedtime } from '@/lib/bedtime';
import { getPref } from '@/lib/prefs';
import i18n from '@/locales';
import { useAuth } from '@/store/auth';

/**
 * 잘 시간 알림 예약 (expo-notifications, 휴대폰 안에서만 · 서버 푸시 없음).
 * 알림 모듈은 켠 사람만 불러옴 (Expo Go 안드로이드는 불러오기만 해도 푸시 안내 경고를 띄워서)
 */
const ID = 'bedtime';
const CHANNEL = 'bedtime';

type Notifications = typeof import('expo-notifications');
let loaded: Promise<Notifications> | null = null;
const load = () => (loaded ??= import('expo-notifications'));

export const bedtimeSupported = Platform.OS !== 'web';

/** 결과: ok = 예약됨 · denied = 알림을 허락하지 않음 · unsupported = 웹 미리보기 */
export type ScheduleResult = 'ok' | 'denied' | 'unsupported';

/** 매일 그 시각에 한 번 (같은 이름으로 다시 예약하면 바뀜). 꺼져 있으면 지움 */
export async function applyBedtime(b: Bedtime): Promise<ScheduleResult> {
  if (!bedtimeSupported) return 'unsupported';
  const N = await load();
  await N.cancelScheduledNotificationAsync(ID).catch(() => {});
  if (!b.on) return 'ok';

  const current = await N.getPermissionsAsync();
  const granted = current.granted || (current.canAskAgain && (await N.requestPermissionsAsync()).granted);
  if (!granted) return 'denied';

  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync(CHANNEL, {
      name: i18n.t('bedtime.channel'),
      importance: N.AndroidImportance.DEFAULT,
    });
  }
  await N.scheduleNotificationAsync({
    identifier: ID,
    content: { title: i18n.t('bedtime.noticeTitle'), body: i18n.t('bedtime.noticeBody'), data: { kind: BEDTIME_KIND } },
    trigger: { type: N.SchedulableTriggerInputTypes.DAILY, hour: b.hour, minute: b.minute, channelId: CHANNEL },
  });
  void listenBedtimeTaps(true);
  return 'ok';
}

/** 알림을 누르면: 로그인했으면 가장 최근 내 조합을 플레이어로 (없으면 홈) */
async function openBedtime() {
  if (useAuth.getState().status !== 'signedIn') {
    router.navigate('/');
    return;
  }
  try {
    const latest = (await playlistApi.mine()).content[0];
    if (latest) router.push({ pathname: '/player/[id]', params: { id: String(latest.id) } });
    else router.navigate('/');
  } catch {
    router.navigate('/');
  }
}

let listening = false;

/**
 * 앱을 켤 때 (루트 화면) · 알림을 켰을 때: 알림을 켜 둔 사람만 모듈을 불러와서
 * 앱이 켜져 있을 때도 알림이 보이게 하고, 알림을 눌러 앱이 열렸으면 최근 조합으로. 여러 번 불러도 한 번만 연결
 */
export async function listenBedtimeTaps(on?: boolean): Promise<void> {
  if (!bedtimeSupported || listening) return;
  if (!(on ?? parseBedtime(await getPref(BEDTIME_PREF)).on)) return;
  listening = true;
  const N = await load();
  N.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  const isBedtime = (r: { notification: { request: { content: { data?: Record<string, unknown> | null } } } } | null) =>
    r?.notification.request.content.data?.kind === BEDTIME_KIND;
  const last = await N.getLastNotificationResponseAsync();
  if (isBedtime(last)) {
    await N.clearLastNotificationResponseAsync();
    void openBedtime();
  }
  N.addNotificationResponseReceivedListener((r) => {
    if (isBedtime(r)) void openBedtime();
  });
}
