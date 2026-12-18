import type { NotificationItem } from '@/api/types';
import i18n from '@/locales';

/**
 * 알림 한 줄 (지금 언어). 한국어는 서버 문장 그대로, 영어는 title·actor·count로 만듦
 * (웹 components/common/Notifications.jsx notificationText와 같은 사전 notif.msg.*)
 */
export function notificationText(n: Pick<NotificationItem, 'type' | 'message' | 'title' | 'actor' | 'count'>): string {
  if (i18n.language !== 'en' || !n.title) return n.message;
  const values = { title: n.title, actor: n.actor ?? '' };
  switch (n.type) {
    case 'BLOCK_APPROVED':
    case 'BLOCK_REJECTED':
      return i18n.t(`notif.msg.${n.type}`, values);
    case 'BLOCK_COLLECTED':
    case 'COMBO_COLLECTED': {
      const kind = n.type === 'BLOCK_COLLECTED' ? 'block' : 'combo';
      if (!n.actor) return i18n.t(`notif.msg.${kind}Someone`, values);
      return n.count > 1 ? i18n.t(`notif.msg.${kind}Many`, { ...values, count: n.count - 1 }) : i18n.t(`notif.msg.${kind}One`, values);
    }
    case 'REQUEST_ANSWERED':
      return n.actor ? i18n.t('notif.msg.REQUEST_ANSWERED', values) : i18n.t('notif.msg.requestSomeone', values);
    case 'NEW_BLOCK':
      return n.actor ? i18n.t('notif.msg.NEW_BLOCK', values) : i18n.t('notif.msg.newBlockSomeone', values);
    // 받은 코인 알림: title = 받은 코인 수, actor = 초대한/초대받은 사람
    case 'COIN_WELCOME':
      return i18n.t('notif.msg.COIN_WELCOME', { coins: n.title });
    case 'COIN_INVITED':
      return n.actor ? i18n.t('notif.msg.COIN_INVITED', { ...values, coins: n.title }) : i18n.t('notif.msg.invitedSomeone', { coins: n.title });
    case 'COIN_INVITE_FRIEND':
      return n.actor ? i18n.t('notif.msg.COIN_INVITE_FRIEND', { ...values, coins: n.title }) : i18n.t('notif.msg.friendSomeone', { coins: n.title });
    // 스토어 환불로 코인이 빠짐 (V31): title = 빠진 코인 수
    case 'COIN_REFUNDED':
      return i18n.t('notif.msg.COIN_REFUNDED', { coins: n.title });
    // 코인 패스(구독)가 갱신돼서 이번 달 코인이 들어옴 (V32): title = 들어온 코인 수
    case 'COIN_PASS':
      return i18n.t('notif.msg.COIN_PASS', { coins: n.title });
    default:
      return n.message;
  }
}
