import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { usePreview } from '@/audio/usePreview';
import { usePreviewClock } from '@/audio/useMixPreview';
import { Chip, IconButton, LitDot, type IconName } from '@/components/ui';
import { formatDuration } from '@/lib/format';
import { lightOf } from '@/lib/glass';
import { mainLayout, NUDGE_SECONDS, PAN_OPTIONS, panOf, useEditor, VOLUME_OPTIONS, volumeOf, type BlockSound } from '@/store/editor';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 고른 블록으로 할 일: 복제 · 듣기 · 옮기기(첫째 줄: 왼쪽/오른쪽, 얹은 블록: ±10초) · 소리(들리는 곳·크기, V29) · 빼기. 안 골랐으면 쌓는 법 한 줄 */
export function ActionPanel() {
  const { t } = useTranslation();
  const editor = useEditor();
  const preview = usePreview();
  const { selected } = editor;
  const [soundOpen, setSoundOpen] = useState(false);

  const mainIndex = selected?.row === 'main' ? editor.main.items.findIndex((i) => i.key === selected.key) : -1;
  const mixItem = selected?.row === 'mix' ? editor.mix.items.find((i) => i.key === selected.key) : undefined;
  const item = mainIndex >= 0 ? editor.main.items[mainIndex] : mixItem;
  const block = item?.block;

  if (!selected || !block || !item) {
    return <View style={styles.panel}><Text style={styles.hint}>{t('action.hint')}</Text></View>;
  }

  const from = mainIndex >= 0 ? mainLayout(editor.main.items)[mainIndex].start : mixItem!.start;
  const listening = preview.previewId === block.id;

  return (
    <View style={styles.panel} testID="action-panel">
      <View style={styles.head}>
        <LitDot size={7} color={lightOf(block.category)} />
        <Text style={styles.title} numberOfLines={1}>{block.title}</Text>
        <Text style={styles.time}>{formatDuration(from)} ~ {formatDuration(from + block.duration)}</Text>
        <IconButton icon="close" size={20} color={colors.muted} label={t('action.deselect')} onPress={() => editor.select(null)} style={styles.close} />
      </View>
      {!block.owned && <Text style={styles.warn}>{t('action.notOwned')}</Text>}
      <View style={styles.tools}>
        <Tool icon="copy-outline" label={t('action.duplicate')} onPress={() => editor.duplicate(selected.key)} testID="action-duplicate" />
        <Tool icon={listening ? 'pause-outline' : 'play-outline'} label={t('action.listen')} disabled={!block.fileUrl} on={listening}
          onPress={() => { usePreviewClock.getState().stop(); preview.toggle(block); }} />
        {mainIndex >= 0 ? (
          <>
            <Tool icon="arrow-back-outline" label={t('action.left')} disabled={mainIndex === 0} onPress={() => editor.moveMain(selected.key, mainIndex - 1)} />
            <Tool icon="arrow-forward-outline" label={t('action.right')} disabled={mainIndex === editor.main.items.length - 1}
              onPress={() => editor.moveMain(selected.key, mainIndex + 1)} />
          </>
        ) : (
          <>
            <Tool icon="arrow-back-outline" label={t('action.minus', { sec: NUDGE_SECONDS })} disabled={from === 0} onPress={() => editor.nudge(selected.key, -NUDGE_SECONDS)} />
            <Tool icon="arrow-forward-outline" label={t('action.plus', { sec: NUDGE_SECONDS })} onPress={() => editor.nudge(selected.key, NUDGE_SECONDS)} />
          </>
        )}
        <Tool icon="ear-outline" label={t('blockSound.button')} on={soundOpen} onPress={() => setSoundOpen((o) => !o)} expanded={soundOpen} testID="action-sound" />
        <Tool icon="trash-outline" label={t('action.remove')} onPress={() => editor.remove(selected.key)} testID="action-remove" />
      </View>
      {soundOpen ? <SoundRow sound={item} onChange={(sound) => editor.setSound(selected.key, sound)} /> : null}
    </View>
  );
}

/** 이 블록만의 들리는 곳(왼쪽 귀·양쪽·오른쪽 귀)·크기 (웹 components/editor/BlockSound.jsx와 같음) */
function SoundRow({ sound, onChange }: { sound: BlockSound; onChange: (sound: BlockSound) => void }) {
  const { t } = useTranslation();
  const pan = panOf(sound);
  const volume = volumeOf(sound);
  return (
    <View style={styles.sound} testID="block-sound">
      <Text style={styles.soundLabel}>{t('blockSound.position')}</Text>
      <View style={styles.soundRow}>
        {PAN_OPTIONS.map((o) => (
          <Chip key={o.key} small label={t(`blockSound.${o.key}`)} active={pan === o.value} onPress={() => onChange({ pan: o.value })} testID={`pan-${o.key}`} />
        ))}
      </View>
      <Text style={styles.soundLabel}>{t('blockSound.size')}</Text>
      <View style={styles.soundRow}>
        {VOLUME_OPTIONS.map((v) => (
          <Chip key={v} small label={t(`blockSound.v${v}`)} active={volume === v} onPress={() => onChange({ volume: v })} testID={`vol-${v}`} />
        ))}
      </View>
      {pan !== 0 ? <Text style={styles.soundNote}>{t('blockSound.note')}</Text> : null}
    </View>
  );
}

function Tool({ icon, label, onPress, disabled, on, expanded, testID }: {
  icon: IconName; label: string; onPress: () => void; disabled?: boolean; on?: boolean; expanded?: boolean; testID?: string;
}) {
  const color = on ? colors.primary : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} testID={testID}
      accessibilityState={{ disabled: !!disabled, expanded }} style={({ pressed }) => [styles.tool, disabled ? { opacity: 0.3 } : pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={21} color={color} />
      <Text style={[styles.toolText, on && { color }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { minHeight: 90, paddingHorizontal: space.page },
  hint: { color: colors.muted, fontSize: 15, lineHeight: 23, paddingTop: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 32 },
  title: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', flexShrink: 1 },
  time: { color: colors.muted, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
  close: { marginLeft: 'auto', marginRight: -6 },
  warn: { color: colors.warn, fontSize: 14, lineHeight: 20, marginTop: 2 },
  tools: { flexDirection: 'row', marginHorizontal: -8 },
  tool: { flex: 1, minWidth: 0, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 },
  toolText: { color: colors.muted, fontSize: 13, lineHeight: 17, fontVariant: ['tabular-nums'] },
  sound: { paddingTop: 8, paddingBottom: 14 },
  soundLabel: { color: colors.faint, fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 6 },
  soundRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  soundNote: { color: colors.faint, fontSize: 14, lineHeight: 20, marginTop: 10 },
});
