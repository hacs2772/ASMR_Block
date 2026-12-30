import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { PlaylistSummary } from '@/api/types';
import { Text } from '@/components/AppText';
import { Bench, BenchThumb } from '@/components/brand/Bench';
import { CollectButton } from '@/components/CollectButton';
import { IconButton } from '@/components/ui';
import { formatMinutes, keepFacts } from '@/lib/format';
import { minutesLabel } from '@/lib/labels';
import { useHidden } from '@/store/hidden';
import { colors, space } from '@/theme';

/** 조합 한 줄 설명: 한 바퀴 18분, 8시간 반복 */
export function useComboLine() {
  const { t } = useTranslation();
  return (p: Pick<PlaylistSummary, 'totalDuration' | 'listenMinutes'>) => [
    t('combo.loop', { length: formatMinutes(p.totalDuration) }),
    p.listenMinutes > 0 ? t('home.repeat', { time: minutesLabel(p.listenMinutes) }) : null,
  ].filter(Boolean).map((fact) => keepFacts(fact ?? '')).join(', ');
}

/** 플레이어 열기. play = 완성본이 없으면 만들고 다 되면 바로 재생 */
export const openCombo = (id: number, play = false) =>
  router.push({ pathname: '/player/[id]', params: play ? { id: String(id), autoplay: '1' } : { id: String(id) } });

/** 추천 조합 한 장: 상자 없이 나무판 한 장 + 아래 이름표. 누르면 듣기, 마음에 들면 한 번에 담기 (웹 ComboCard와 같음) */
export const ComboCard = memo(function ComboCard({ playlist, style }: { playlist: PlaylistSummary; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const line = useComboLine();
  const hidden = useHidden((s) => s.ids.includes(playlist.owner?.id));
  if (hidden) return null;
  const heard = [
    playlist.collect.collectCount > 0 ? t('combos.collectors', { count: playlist.collect.collectCount }) : null,
    playlist.recentPlays ? t('combos.weekPlays', { count: playlist.recentPlays }) : null,
  ].filter(Boolean).join(', ');
  return (
    <View style={style}>
      <Pressable accessibilityRole="button" accessibilityHint={t('combo.playA11y', { title: playlist.title })} onPress={() => openCombo(playlist.id)} testID={`playlist-${playlist.id}`}>
        {({ pressed }) => (
          <>
            <Bench combo={playlist} u={23} s={1.3} h={7.7} width={width} on={pressed ? 0.75 : 0.45} />
            <View style={styles.under}>
              <Text style={styles.title} numberOfLines={2}>{playlist.title}</Text>
              <Text style={styles.meta}>{line(playlist)}, {'@'}{'\u2060'}{playlist.owner.nickname}</Text>
              {heard ? <Text style={styles.heard}>{heard}</Text> : null}
            </View>
          </>
        )}
      </Pressable>
      <CollectButton playlist={playlist} compact style={styles.collect} />
    </View>
  );
});

/** 조합 한 줄: 작은 나무판 + 이름 + 설명. onEdit을 주면 오른쪽에 고치기 (웹 ComboRow와 같음) */
export function ComboRow({ playlist, onPress, onEdit, line, testID, hint }: {
  playlist: PlaylistSummary; onPress: () => void; onEdit?: () => void;
  /** 설명 대신 보여 줄 한 줄 (예: 잘 잔 밤 2번) */
  line?: string; testID?: string;
  /** 화면을 읽어 줄 때: 이름과 설명을 다 읽은 뒤 덧붙이는 말 (이름표로 주면 설명을 안 읽어 줌) */
  hint?: string;
}) {
  const { t } = useTranslation();
  const describe = useComboLine();
  const source = playlist.collect?.sourceOwner;
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityHint={hint ?? t('combo.playA11y', { title: playlist.title })} onPress={onPress}
        style={styles.rowMain} testID={testID ?? `playlist-${playlist.id}`}>
        {({ pressed }) => (
          <>
            <BenchThumb combo={playlist} on={pressed ? 1 : 0.6} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.rowTitle} numberOfLines={2}>{playlist.title}</Text>
              <Text style={styles.rowLine} numberOfLines={2}>{line ?? `${describe(playlist)}${source ? `, ${t('combo.byOwner', { nickname: source.nickname })}` : ''}`}</Text>
            </View>
          </>
        )}
      </Pressable>
      {onEdit && <IconButton icon="create-outline" size={21} color={colors.muted} label={t('combo.editA11y', { title: playlist.title })} onPress={onEdit} style={styles.edit} />}
    </View>
  );
}

const styles = StyleSheet.create({
  under: { paddingHorizontal: space.page, paddingTop: 14 },
  title: { color: colors.text, fontSize: 19, lineHeight: 26, fontWeight: '500', letterSpacing: -0.3 },
  meta: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 2 },
  heard: { color: colors.faint, fontSize: 14, lineHeight: 20, marginTop: 2 },
  collect: { alignSelf: 'flex-start', marginLeft: space.page, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14 },
  rowTitle: { color: colors.text, fontSize: 17, lineHeight: 23, fontWeight: '500', letterSpacing: -0.2 },
  rowLine: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 2 },
  edit: { width: 44, height: 44, marginRight: -11 },
});
