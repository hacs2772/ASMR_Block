import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { inviteApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import { Button, Field, Label } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { shareLink, shareLinks } from '@/lib/share';
import { colors, display } from '@/theme';
import { Setting } from './Setting';

/**
 * 내 정보 "친구 초대" (V24): 내 초대 링크 보내기 · 초대한 친구 수, 환영 코인 안내,
 * 가입하고 며칠 안이면 친구에게 받은 코드 넣기 (웹 components/profile/InviteCard.jsx와 같음). 쿼리 키 ['invite']
 */
export function InviteCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const query = useQuery(queries.invite);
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
    <Setting title={t('invite.title')} hint={t('invite.lead', { bonus: invite.bonus })} testID="invite-card">
      {/* 좁은 휴대폰에서는 코드가 잘리지 않게 버튼이 아래 줄로 */}
      <View style={styles.shareRow}>
        <Text style={styles.code} selectable numberOfLines={1} testID="invite-code">{invite.code}</Text>
        <Button title={t('invite.share')} variant="secondary" onPress={send} testID="invite-share" />
      </View>
      <Text style={[styles.line, { marginTop: 14 }]} testID="invite-status">
        {t('invite.status', { invited: invite.invited, rewarded: invite.rewarded, max: invite.max })}
      </Text>
      {invite.welcomeBonus > 0 ? (
        <Text style={styles.line} testID="welcome-hint">
          {invite.welcomeReceived ? t('invite.welcomeDone') : t('invite.welcomeTodo', { bonus: invite.welcomeBonus })}
        </Text>
      ) : null}
      {invite.invitedBy ? (
        <Text style={styles.line} testID="invited-by">
          {t('invite.invitedBy', { nickname: invite.invitedBy.nickname ?? '' })}{' '}
          {invite.invitedBy.rewarded ? t('invite.invitedByDone') : t('invite.invitedByTodo')}
        </Text>
      ) : null}
      {invite.canRedeem ? (
        <View style={{ marginTop: 28 }}>
          <Label>{t('invite.enter')}</Label>
          <View style={styles.codeRow}>
            <Field style={{ flex: 1, minWidth: 0 }} value={code} onChangeText={(v) => setCode(v.toUpperCase())} maxLength={20}
              autoCapitalize="characters" autoCorrect={false} placeholder={t('invite.enterPh')}
              accessibilityLabel={t('invite.enter')} returnKeyType="done" onSubmitEditing={() => void redeem()} testID="invite-input" />
            <Button title={t('invite.enterBtn')} variant="secondary" onPress={() => void redeem()} loading={busy} disabled={!code.trim()} testID="invite-redeem" />
          </View>
          <Text style={styles.small}>{t('invite.enterHint', { days: invite.redeemDays })}</Text>
        </View>
      ) : null}
    </Setting>
  );
}

const styles = StyleSheet.create({
  shareRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 22, rowGap: 14 },
  code: { ...display(30, 1.3), letterSpacing: 3.4 },
  line: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 2 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  small: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 9 },
});
