import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { sleepApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import { Button, TextButton } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { listenedLabel, nightLabel, RATINGS, thanksOf } from '@/lib/sleepLog';
import { useAuth } from '@/store/auth';
import { colors, display } from '@/theme';

/**
 * 홈 맨 위, 아침 한 번: "어젯밤 잘 잤어요?" (어젯밤 조합을 틀었고 아직 답하지 않았으면, 새벽 4시부터 — 서버가 정함).
 * 답하면 잘 잔 밤의 소리를 취향·오늘 밤 조합에 반영, 건너뛰기를 누르면 그 밤은 다시 안 물어봄 (웹 components/sleep/SleepCheck.jsx와 같음)
 */
export function SleepCheck() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const pending = useQuery({ ...queries.sleepPending, enabled: signedIn });
  // 답한 밤도 같이 기억: 앱은 며칠씩 켜져 있어서, 안 그러면 다음 날 아침에 묻지 않고 어제의 고마워요가 그대로 남음
  const [answered, setAnswered] = useState<{ night: string; rating: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const p = pending.data;

  const answer = async (rating: number) => {
    if (!p || busy) return;
    setBusy(true);
    try {
      await sleepApi.rate(p.night, rating);
      if (rating === 0) queryClient.setQueryData(['sleep', 'pending'], null);
      else setAnswered({ night: p.night, rating });
      // 최근 7일·이번 주 리포트·홈 "잘 잤던 날 들은 조합"을 새로 받음 (물어보는 카드는 아래에서 직접 바꿈)
      void queryClient.invalidateQueries({ queryKey: ['sleep', 'week'] });
      void queryClient.invalidateQueries({ queryKey: ['sleep', 'good-combos'] });
      void queryClient.invalidateQueries({ queryKey: ['blocks', 'forYou'] });
    } catch (e) {
      notify(t('sleepLog.failed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!signedIn || !p) return null;
  if (answered?.night === p.night) {
    return <View style={styles.box} testID="sleep-thanks"><Text style={styles.thanks}>{thanksOf(answered.rating)}</Text></View>;
  }
  const longest = Math.max(0, ...p.combos.map((c) => c.minutes));
  return (
    <View style={styles.box} testID="sleep-check">
      <Text style={styles.title} accessibilityRole="header">{t('sleepLog.askTitle')}</Text>
      <Text style={styles.meta} numberOfLines={2}>
        {nightLabel(p.night)} · {listenedLabel(longest)} · {t('sleepLog.listenedCombos', { combos: p.combos.map((c) => c.title).join(', ') })}
      </Text>
      <View style={styles.row}>
        {RATINGS.map((r) => (
          <Button key={r.value} title={t(`sleepLog.${r.key}`)} variant="secondary" compact onPress={() => void answer(r.value)} disabled={busy} testID={`sleep-${r.key}`} />
        ))}
        <TextButton title={t('sleepLog.skip')} color={colors.faint} onPress={() => void answer(0)} disabled={busy} testID="sleep-skip" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, paddingVertical: 18, marginBottom: 26 },
  title: { ...display(21) },
  meta: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  thanks: { color: colors.text, fontSize: 16, lineHeight: 24 },
});
