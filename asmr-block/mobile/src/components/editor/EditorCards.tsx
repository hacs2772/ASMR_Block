import Slider from '@react-native-community/slider';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { TextTabs } from '@/components/ui';
import { LISTEN_OPTIONS, listenOptionLabel, useEditor } from '@/store/editor';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 위에 얹은 소리 크기 (얹은 블록이 있을 때만) */
export function LayerVolume() {
  const { t } = useTranslation();
  const volume = useEditor((s) => s.mix.volume);
  const layered = useEditor((s) => s.mix.items.length > 0);
  const setMixVolume = useEditor((s) => s.setMixVolume);
  if (!layered) return null;
  return (
    <View style={styles.volume} testID="layer-volume">
      <Text style={styles.label}>{t('cards.volLabel')}</Text>
      <Slider style={styles.slider} minimumValue={0} maximumValue={1} step={0.05} value={volume} onValueChange={setMixVolume}
        minimumTrackTintColor={colors.primary} maximumTrackTintColor={colors.borderStrong} thumbTintColor={colors.knobOn} accessibilityLabel={t('cards.volLabel')} />
      <Text style={styles.value} testID="mix-volume">{Math.round(volume * 100)}%</Text>
    </View>
  );
}

/** 얼마나 들을까요: 한 바퀴를 그 시간 동안 이어서 반복 (웹 ListenTime과 같음) */
export function ListenRow() {
  const { t } = useTranslation();
  const listenMinutes = useEditor((s) => s.listenMinutes);
  const setListenMinutes = useEditor((s) => s.setListenMinutes);
  return (
    <View style={styles.listen}>
      <Text style={[styles.label, { paddingHorizontal: space.page }]}>{t('cards.listenLabel')}</Text>
      <TextTabs value={String(listenMinutes)} onChange={(key) => setListenMinutes(Number(key))}
        items={LISTEN_OPTIONS.map((o) => ({ key: String(o.minutes), label: listenOptionLabel(o.minutes), testID: `listen-${o.minutes}` }))} />
    </View>
  );
}

const styles = StyleSheet.create({
  volume: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.page, minHeight: 52 },
  slider: { flex: 1, height: 36 },
  value: { color: colors.muted, fontSize: 14, width: 42, textAlign: 'right', fontVariant: ['tabular-nums'] },
  label: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  listen: { paddingTop: 14 },
});
