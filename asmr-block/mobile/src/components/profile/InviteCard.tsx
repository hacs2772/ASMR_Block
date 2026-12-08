import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { inviteApi } from '@/api/endpoints';
import { Button } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { shareLink, shareLinks } from '@/lib/share';
import { colors, plate, radius, space } from '@/theme';

/**
 * 내 정보 "친구 초대" (V24): 내 초대 링크 보내기 · 초대한 친구 수, 환영 코인 안내,
 * 가입하고 며칠 안이면 친구에게 받은 코드 넣기 (웹 components/profile/InviteCard.jsx와 같음). 쿼리 키 ['invite']
 */
export function InviteCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['invite'], queryFn: inviteApi.mine });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const invite = query.data;
  if (!invite) return null;

  const send = () => void shareLink(t('invite.shareTitle'), shareLinks.invite(invite.code), t('invite.shareText', { bonus: invite.bonus }));
  const redeem = async () => {
    const value = code.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      const next = await inviteApi.redeem(value);
      queryClient.setQueryData(['invite'], next);
      setCode('');
      // 이미 조합이 있으면 바로 코인, 아니면 첫 조합을 만들 때
      notify(t('invite.redeemed'), next.invitedBy?.rewarded ? t('invite.redeemedNow', { bonus: next.bonus }) : t('invite.redeemedLater', { bonus: next.bonus }));
      void queryClient.invalidateQueries({ queryKey: ['wallet'] });
    } catch (e) {
      notify(t('invite.redeemFailed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card} testID="invite-card">
      <View style={styles.head}>
        <Ionicons name="gift" size={20} color={colors.primaryText} />
        <Text style={styles.title}>{t('invite.title')}</Text>
      </View>
      <Text style={styles.lead}>{t('invite.lead', { bonus: invite.bonus })}</Text>
      {/* 좁은 휴대폰에서는 코드가 잘리지 않게 버튼이 아래 줄로 */}
      <View style={styles.shareRow}>
        <Text style={styles.code} selectable numberOfLines={1} testID="invite-code">{invite.code}</Text>
        <Button title={t('invite.share')} icon="share-social" compact onPress={send} testID="invite-share" />
      </View>
      <Text style={styles.small} testID="invite-status">
        {t('invite.status', { invited: invite.invited, rewarded: invite.rewarded, max: invite.max })}
      </Text>
      {invite.welcomeBonus > 0 ? (
        <Text style={styles.box} testID="welcome-hint">
          {invite.welcomeReceived ? t('invite.welcomeDone') : t('invite.welcomeTodo', { bonus: invite.welcomeBonus })}
        </Text>
      ) : null}
      {invite.invitedBy ? (
        <Text style={styles.small} testID="invited-by">
          {t('invite.invitedBy', { nickname: invite.invitedBy.nickname ?? '' })}{' '}
          {invite.invitedBy.rewarded ? t('invite.invitedByDone') : t('invite.invitedByTodo')}
        </Text>
      ) : null}
      {invite.canRedeem ? (
        <View style={styles.redeem}>
          <Text style={styles.label}>{t('invite.enter')}</Text>
          <View style={styles.codeRow}>
            <TextInput style={styles.input} value={code} onChangeText={(v) => setCode(v.toUpperCase())} maxLength={20}
              autoCapitalize="characters" autoCorrect={false} placeholder={t('invite.enterPh')} placeholderTextColor={colors.faint}
              accessibilityLabel={t('invite.enter')} returnKeyType="done" onSubmitEditing={() => void redeem()} testID="invite-input" />
            <Button title={t('invite.enterBtn')} variant="secondary" compact onPress={() => void redeem()} loading={busy}
              disabled={!code.trim()} testID="invite-redeem" />
          </View>
          <Text style={styles.small}>{t('invite.enterHint', { days: invite.redeemDays })}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { color: colors.text, fontSize: 15, fontWeight: '800' },
  lead: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  shareRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  code: {
    flexGrow: 1, flexBasis: 150, color: colors.text, fontSize: 15, fontWeight: '800', letterSpacing: 2,
    backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 10, overflow: 'hidden',
  },
  small: { color: colors.faint, fontSize: 12, lineHeight: 17 },
  box: {
    color: colors.muted, fontSize: 12, lineHeight: 17, backgroundColor: colors.bg, borderRadius: radius.md,
    paddingHorizontal: space.md, paddingVertical: 10, overflow: 'hidden',
  },
  redeem: { gap: 6, marginTop: space.xs, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  input: {
    flex: 1, minWidth: 0, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    color: colors.text, fontSize: 14, paddingHorizontal: space.md, paddingVertical: 10,
  },
});
