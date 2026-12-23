import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { sellerApi } from '@/api/endpoints';
import type { CreatorMyStats } from '@/api/types';
import { Figures } from '@/components/ui';
import { barsOf, dayLabel, ticksOf, tipOf, type StatsMetric } from '@/lib/creatorStats';
import { localeOf } from '@/locales';
import { colors } from '@/theme';

/**
 * 블록 판매 탭 "내 블록 통계" (웹 components/sell/CreatorStats.jsx와 같은 내용).
 * 숫자 네 칸(담은 사람 · 쓰인 조합 · 14일 새로 담김 · 14일 들음) + 최근 14일 막대그래프.
 * 막대는 한 번에 하나만 (담김과 들음은 크기가 달라 한 축에 같이 그리지 않음) → 아래 두 칸을 눌러 바꿈.
 * 쿼리 키가 ['my-uploads', …]라 새로 올리거나 고치면 같이 새로 받음
 */
export function CreatorStats() {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['my-uploads', 'stats'], queryFn: sellerApi.stats });
  const [metric, setMetric] = useState<StatsMetric>('collects');
  const s = query.data;
  if (!s) return null;
  const num = (n: number) => n.toLocaleString(localeOf());
  const total = metric === 'plays' ? s.plays14d : s.collects14d;
  return (
    <View style={styles.box} testID="creator-stats">
      <Text style={styles.title}>{t('cstats.title')}</Text>
      <Text style={styles.line} testID="cstats-listed">{t('cstats.listed', { listed: num(s.listedBlocks), pending: num(s.pendingBlocks) })}</Text>
      <Figures style={{ marginTop: 20 }} items={[
        { key: 'collectors', label: t('cstats.collectors'), value: t('cstats.people', { n: num(s.collectors) }), testID: 'cstats-collectors' },
        { key: 'combos', label: t('cstats.combos'), value: t('cstats.count', { n: num(s.usedInCombos) }), testID: 'cstats-combos' },
        { key: 'collects', label: t('cstats.collects'), value: t('cstats.people', { n: num(s.collects14d) }), active: metric === 'collects', onPress: () => setMetric('collects'), testID: 'cstats-collects' },
        { key: 'plays', label: t('cstats.plays'), value: t('cstats.times', { n: num(s.plays14d) }), active: metric === 'plays', onPress: () => setMetric('plays'), testID: 'cstats-plays' },
      ]} />
      <Text style={[styles.line, { marginTop: 16 }]} testID="cstats-more">{t('cstats.more', { followers: num(s.followers ?? 0), tingles: num(s.tingles ?? 0) })}</Text>
      <Text style={styles.chartTitle} testID="cstats-chart-title">{t(metric === 'plays' ? 'cstats.chartPlays' : 'cstats.chartCollects')}</Text>
      {total === 0 ? <Text style={[styles.line, { marginTop: 6 }]} testID="cstats-empty">{t('cstats.empty')}</Text>
        : <Chart key={metric} days={s.days} metric={metric} />}
      <Text style={styles.note}>{t('cstats.note')}</Text>
    </View>
  );
}

/** 최근 14일 막대: 가장 큰 날에만 숫자, 막대를 누르면 그날 숫자가 위에 (다시 누르면 지움) */
function Chart({ days, metric }: { days: CreatorMyStats['days']; metric: StatsMetric }) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<number | null>(null);
  const b = barsOf(days, metric);
  const n = days.length;
  return (
    <View>
      <Text style={styles.readout} numberOfLines={1} testID="cstats-tip">
        {picked !== null && days[picked] ? tipOf(days[picked].date, metric, b.values[picked]) : ' '}
      </Text>
      <View style={styles.plot} testID="cstats-chart">
        {days.map((d, i) => {
          const h = b.heights[i];
          return (
            <Pressable key={d.date} style={styles.column} onPress={() => setPicked(picked === i ? null : i)}
              accessibilityRole="button" accessibilityLabel={tipOf(d.date, metric, b.values[i])} testID={`cstats-bar-${i}`}>
              {h > 0 ? <View style={[styles.bar, { height: `${h * 100}%`, opacity: picked === null ? 0.9 : picked === i ? 1 : 0.4 }]} /> : null}
              {picked === null && i === b.maxIndex ? (
                <View pointerEvents="none" style={[styles.maxWrap, { bottom: `${h * 100}%` }]}>
                  <Text style={styles.maxLabel}>{b.values[i].toLocaleString(localeOf())}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.ticks}>
        {ticksOf(n).map((i) => (
          <View key={i} style={[styles.tick, i === 0 ? { left: 0, alignItems: 'flex-start' }
            : i === n - 1 ? { right: 0, alignItems: 'flex-end' }
              : { left: `${((i + 0.5) / n) * 100}%`, marginLeft: -50, alignItems: 'center' }]}>
            <Text style={styles.tickLabel} numberOfLines={1}>{i === n - 1 ? t('cstats.today') : dayLabel(days[i].date)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 30 },
  title: { color: colors.text, fontSize: 18, lineHeight: 25, fontWeight: '500' },
  line: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  chartTitle: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', marginTop: 28 },
  readout: { color: colors.muted, fontSize: 14, lineHeight: 20, minHeight: 20, marginTop: 2 },
  plot: {
    height: 128, paddingTop: 24, flexDirection: 'row', alignItems: 'flex-end', gap: 4, borderBottomWidth: 1, borderBottomColor: colors.borderStrong,
  },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '100%', maxWidth: 24, backgroundColor: colors.primary, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  maxWrap: { position: 'absolute', left: -20, right: -20, alignItems: 'center', marginBottom: 3 },
  maxLabel: { color: colors.text, fontSize: 14, lineHeight: 18 },
  ticks: { height: 20, marginTop: 7 },
  tick: { position: 'absolute', top: 0, width: 100 },
  tickLabel: { color: colors.faint, fontSize: 13, lineHeight: 18 },
  note: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 14 },
});
