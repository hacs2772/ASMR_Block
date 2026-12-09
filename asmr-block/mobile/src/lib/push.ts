import type { Href } from 'expo-router';
import type { NotificationItem } from '@/api/types';

/**
 * 휴대폰 알림(서버 푸시, V30) 계산만 모은 곳 (jest __tests__/push.test.ts).
 * 켜고 끄기·받기는 lib/pushNotice.ts
 */

/** 이 기기에서 휴대폰 알림을 켰는지 + 서버에 올린 토큰 (SecureStore) */
export const PUSH_PREF = 'asmr.push.v1';

export type PushPref = { on: boolean; token: string | null };

export const PUSH_OFF: PushPref = { on: false, token: null };

export function parsePushPref(raw: string | null | undefined): PushPref {
  if (!raw) return PUSH_OFF;
  try {
    const v = JSON.parse(raw) as Partial<PushPref>;
    return { on: v.on === true, token: typeof v.token === 'string' && v.token ? v.token : null };
  } catch {
    return PUSH_OFF;
  }
}

export function serializePushPref(p: PushPref): string {
  return JSON.stringify({ on: p.on, token: p.token });
}

/** 서버가 받는 토큰 모양 (서버 PushService.TOKEN_PATTERN과 같음) */
export const PUSH_TOKEN_PATTERN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,120}]$/;

export type NotificationTarget = NonNullable<NotificationItem['target']>;

/** 서버 푸시에 실려 오는 data (`kind: "notification"`)에서 갈 곳을 꺼냄. 모양이 다르면 null */
export function pushTarget(data: unknown): { notificationId: number | null; target: NotificationTarget | null } | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.kind !== 'notification') return null;
  const notificationId = typeof d.notificationId === 'number' ? d.notificationId : null;
  const t = d.target as Record<string, unknown> | null | undefined;
  const kinds: NotificationTarget['kind'][] = ['BLOCK', 'UPLOADS', 'COMBO', 'CREATOR_BLOCK', 'COINS'];
  if (!t || typeof t !== 'object' || !kinds.includes(t.kind as NotificationTarget['kind'])) {
    return { notificationId, target: null };
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    notificationId,
    target: { kind: t.kind as NotificationTarget['kind'], id: num(t.id), creatorId: num(t.creatorId) },
  };
}

/**
 * 알림을 누르면 갈 화면 (알림 화면 목록 · 휴대폰 알림 둘 다).
 * navigate = 탭 화면이라 새로 쌓지 않고 그 탭으로. 갈 곳이 없으면 null
 */
export function notificationRoute(target: NotificationTarget | null, myId: number | null | undefined): { href: Href; navigate: boolean } | null {
  if (!target) return null;
  switch (target.kind) {
    case 'BLOCK':
      if (!myId) return null;
      return { href: { pathname: '/creator/[id]', params: { id: String(myId), block: String(target.id) } }, navigate: false };
    case 'CREATOR_BLOCK':
      if (!target.creatorId) return null;
      return { href: { pathname: '/creator/[id]', params: { id: String(target.creatorId), block: String(target.id) } }, navigate: false };
    case 'COINS':
      return { href: '/coins', navigate: false };
    case 'UPLOADS':
      return { href: '/upload', navigate: true };
    case 'COMBO':
      if (!target.id) return null;
      return { href: { pathname: '/player/[id]', params: { id: String(target.id) } }, navigate: false };
    default:
      return null;
  }
}
