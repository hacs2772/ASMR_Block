import { notificationRoute, parsePushPref, PUSH_OFF, PUSH_TOKEN_PATTERN, pushTarget, serializePushPref } from '@/lib/push';

describe('휴대폰 알림 설정', () => {
  it('저장한 값을 그대로 읽음', () => {
    const p = { on: true, token: 'ExponentPushToken[abcdEFGH1234]' };
    expect(parsePushPref(serializePushPref(p))).toEqual(p);
  });

  it('없거나 깨진 값은 꺼짐', () => {
    expect(parsePushPref(null)).toEqual(PUSH_OFF);
    expect(parsePushPref('{')).toEqual(PUSH_OFF);
    expect(parsePushPref('{"on":"yes","token":5}')).toEqual(PUSH_OFF);
  });

  it('토큰 모양은 서버와 같은 규칙', () => {
    expect(PUSH_TOKEN_PATTERN.test('ExponentPushToken[abcdEFGH1234]')).toBe(true);
    expect(PUSH_TOKEN_PATTERN.test('ExpoPushToken[abcd-EFGH_1234]')).toBe(true);
    expect(PUSH_TOKEN_PATTERN.test('ExponentPushToken[short]')).toBe(false);
    expect(PUSH_TOKEN_PATTERN.test('fcm-token')).toBe(false);
  });
});

describe('휴대폰 알림을 누르면 갈 곳', () => {
  it('서버 data에서 갈 곳을 꺼냄', () => {
    expect(pushTarget({ kind: 'notification', notificationId: 7, type: 'NEW_BLOCK', target: { kind: 'CREATOR_BLOCK', id: 3, creatorId: 9 } }))
      .toEqual({ notificationId: 7, target: { kind: 'CREATOR_BLOCK', id: 3, creatorId: 9 } });
    expect(pushTarget({ kind: 'notification', notificationId: 8, type: 'COIN_WELCOME' }))
      .toEqual({ notificationId: 8, target: null });
  });

  it('다른 알림(잘 시간)이나 모르는 갈 곳은 무시', () => {
    expect(pushTarget({ kind: 'bedtime' })).toBeNull();
    expect(pushTarget(null)).toBeNull();
    expect(pushTarget({ kind: 'notification', notificationId: 1, target: { kind: 'SOMEWHERE', id: 1 } }))
      .toEqual({ notificationId: 1, target: null });
  });

  it('알림 화면 목록과 같은 화면으로', () => {
    expect(notificationRoute({ kind: 'BLOCK', id: 5 }, 2))
      .toEqual({ href: { pathname: '/creator/[id]', params: { id: '2', block: '5' } }, navigate: false });
    expect(notificationRoute({ kind: 'BLOCK', id: 5 }, null)).toBeNull();
    expect(notificationRoute({ kind: 'CREATOR_BLOCK', id: 5, creatorId: 4 }, 2))
      .toEqual({ href: { pathname: '/creator/[id]', params: { id: '4', block: '5' } }, navigate: false });
    expect(notificationRoute({ kind: 'UPLOADS', id: null }, 2)).toEqual({ href: '/upload', navigate: true });
    expect(notificationRoute({ kind: 'COINS', id: null }, 2)).toEqual({ href: '/coins', navigate: false });
    expect(notificationRoute({ kind: 'COMBO', id: 11 }, 2))
      .toEqual({ href: { pathname: '/player/[id]', params: { id: '11' } }, navigate: false });
    expect(notificationRoute(null, 2)).toBeNull();
  });
});
