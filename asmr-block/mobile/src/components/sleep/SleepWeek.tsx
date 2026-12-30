import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { sleepApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import { Setting } from '@/components/profile/Setting';
import { GoodComboRow } from '@/components/sleep/GoodNightCombos';
import { Figures, LitDot, Segmented } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { categoryName } from '@/lib/labels';
import type { SleepReport } from '@/api/types';
import { compareOf, listenedLabel, listenedShort, nightLabel, RATINGS, ratingOf, weekdayOf } from '@/lib/sleepLog';
import { colors, glow } from '@/theme';

/** 답 → 창문에 켜진 불 (높이·밝기): 잘 잔 밤일수록 환함 (웹과 같은 값) */
const LIGHT: Record<number, readonly [`${number}%`, number]> = { 3: ['100%', 1], 2: ['56%', 0.72], 1: ['16%', 0.5] };

/**
 * 내 정보: 최근 7일 잠 기록 = 밤마다 창문 하나(잘 잔 밤일수록 환함, 틀었는데 답이 없으면 작은 불빛).
 * 누르면 그 밤을 기록하거나 바꿈. 아래는 이번 주 리포트(잘 잔 밤 · 틀어 본 밤 · 들은 시간 + 지난주와 비교),
 * 잘 잔 밤에 많이 들은 소리, 이번 주 가장 잘 잔 조합 다시 듣기 (웹 components/sleep/SleepWeek.jsx와 같음)
 */
export function SleepWeek() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const week = useQuery(queries.sleepWeek);
  const [open, setOpen] = useState<string | null>(null);
  const data = week.data;

  const rate = async (night: string, rating: number) => {
    try {
      await sleepApi.rate(night, rating);
      setOpen(null);
      void queryClient.invalidateQueries({ queryKey: ['sleep'] });
    } catch (e) {
      notify(t('sleepLog.failed'), (e as Error).message);
    }
  };

  if (!data) return null;
  const selected = data.nights.find((n) => n.night === open);
  const anything = data.nights.some((n) => n.rating != null || n.combos.length > 0);
  return (
    <Setting title={t('sleepLog.weekTitle')} hint={t(anything ? 'sleepLog.weekHint' : 'sleepLog.weekEmpty')} testID="sleep-week">
      <View style={styles.nights}>
        {data.nights.map((n) => {
          const r = ratingOf(n.rating);
          const on = open === n.night;
          const lit = n.rating ? LIGHT[n.rating] : undefined;
          return (
            <Pressable key={n.night} accessibilityRole="button" accessibilityState={{ selected: on }}
              accessibilityLabel={`${nightLabel(n.night)} · ${r ? t(`sleepLog.${r.key}`) : t('sleepLog.noRecord')}`}
              onPress={() => setOpen(on ? null : n.night)} style={styles.night} testID={`sleep-night-${n.night}`}>
              <View style={[styles.window, n.rating === 3 && styles.windowLit, on && styles.windowOn]}>
                <View style={[styles.pane, (on || n.rating === 3) && { borderColor: on ? colors.head : colors.litLine }]}>
                  {lit ? <LinearGradient colors={[colors.windowTop, colors.windowBottom]} style={[styles.light, { height: lit[0], opacity: lit[1] }]} /> : null}
                  {!r && n.combos.length > 0 ? <LitDot /> : null}
                </View>
              </View>
              <Text style={[styles.weekday, on && { color: colors.text }]}>{weekdayOf(n.night)}</Text>
            </Pressable>
          );
        })}
      </View>
      {selected ? (
        <View style={{ marginTop: 18 }} testID="sleep-night-detail">
          <Text style={styles.detail}>
            {nightLabel(selected.night)}{selected.combos.length > 0 ? <Text style={{ color: colors.muted }}> · {listenedLabel(selected.minutes)}</Text> : null}
          </Text>
          {selected.combos.length > 0 ? (
            <Text style={styles.line} numberOfLines={1}>{t('sleepLog.listenedCombos', { combos: selected.combos.map((c) => c.title).join(', ') })}</Text>
          ) : null}
          <Segmented style={{ marginTop: 12 }} value={ratingOf(selected.rating)?.key ?? null}
            onChange={(key) => { const r = RATINGS.find((x) => x.key === key); if (r) void rate(selected.night, r.value); }}
            items={RATINGS.map((r) => ({ key: r.key, label: t(`sleepLog.${r.key}`), testID: `sleep-rate-${r.key}` }))} />
        </View>
      ) : null}
      {anything && data.report ? <Report report={data.report} /> : null}
      {data.goodTriggers.length > 0 ? (
        <Text style={[styles.line, { marginTop: 22 }]}>
          {t('sleepLog.goodWith', { triggers: data.goodTriggers.map((g) => categoryName(g.code, g.name).replace(/ /g, '\u00A0')).join(', ') })}
        </Text>
      ) : null}
      {data.report?.best ? (
        <View style={{ marginTop: 28 }} testID="sleep-best">
          <Text style={[styles.detail, { marginBottom: 10 }]}>{t('sleepLog.best')}</Text>
          <GoodComboRow good={data.report.best} />
        </View>
      ) : null}
    </Setting>
  );
}

/** 이번 주 리포트: 숫자 세 칸 + 지난주와 비교한 한 줄 (지난주 기록이 없으면 비교 줄은 안 보임) */
function Report({ report }: { report: SleepReport }) {
  const { t } = useTranslation();
  const compare = compareOf(report);
  return (
    <View style={{ marginTop: 30 }} testID="sleep-report">
      <Figures columns={3} items={[
        { key: 'good', label: t('sleepLog.statGood'), value: t('sleepLog.nights', { n: report.good }), testID: 'report-good' },
        { key: 'played', label: t('sleepLog.statPlayed'), value: t('sleepLog.nights', { n: report.playedNights }), testID: 'report-played' },
        { key: 'listened', label: t('sleepLog.statListened'), value: listenedShort(report.minutes), testID: 'report-listened' },
      ]} />
      {compare ? <Text style={[styles.line, { marginTop: 14 }]} testID="report-compare">{compare.text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nights: { flexDirection: 'row', gap: 9 },
  night: { flex: 1, alignItems: 'center', gap: 9 },
  window: { width: '100%', maxWidth: 50, height: 70, borderRadius: 7 },
  windowLit: { boxShadow: glow.window },
  windowOn: { boxShadow: glow.button },
  pane: {
    flex: 1, borderRadius: 7, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.hairStrong, backgroundColor: colors.wash,
  },
  light: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  weekday: { color: colors.faint, fontSize: 14, lineHeight: 19 },
  detail: { color: colors.text, fontSize: 16, lineHeight: 23 },
  line: { color: colors.muted, fontSize: 15, lineHeight: 22 },
});
