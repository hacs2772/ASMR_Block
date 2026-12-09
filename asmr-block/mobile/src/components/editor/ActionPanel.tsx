import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { usePreview } from '@/audio/usePreview';
import { usePreviewClock } from '@/audio/useMixPreview';
import { Chip, type IconName } from '@/components/ui';
import { formatDuration } from '@/lib/format';
import { mainLayout, NUDGE_SECONDS, PAN_OPTIONS, panOf, useEditor, VOLUME_OPTIONS, volumeOf, type BlockSound } from '@/store/editor';
import { categoryFallbackColor, colors, plate, radius, space } from '@/theme';
import { Trans, useTranslation } from 'react-i18next';

/** 고른 블록으로 할 일: 복제 · 듣기 · 옮기기(첫째 줄: 왼쪽/오른쪽, 둘째 줄: ±10초) · 소리(들리는 곳·크기, V29) · 빼기 */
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
    return (
      <View style={[styles.panel, styles.hintPanel]}>
        <Text style={styles.hint}><Trans i18nKey="action.hint" components={{ b: <Text style={styles.hintStrong} /> }} /></Text>
      </View>
    );
  }

  const from = mainIndex >= 0 ? mainLayout(editor.main.items)[mainIndex].start : mixItem!.start;
  const color = block.category?.color ?? categoryFallbackColor;

  return (
    <View style={styles.panel} testID="action-panel">
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.title} numberOfLines={1}>{block.title}</Text>
        <Text style={styles.time}>{formatDuration(from)} ~ {formatDuration(from + block.duration)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('action.deselect')} onPress={() => editor.select(null)} hitSlop={8} style={styles.close}>
          <Ionicons name="close" size={18} color={colors.muted} />
        </Pressable>
      </View>
      {!block.owned && <Text style={styles.warn}>{t('action.notOwned')}</Text>}
      <View style={styles.row}>
        <Action icon="copy-outline" label={t('action.duplicate')} primary onPress={() => editor.duplicate(selected.key)} testID="action-duplicate" />
        <Action icon={preview.previewId === block.id ? 'pause' : 'play'} label={t('action.listen')} disabled={!block.fileUrl}
          onPress={() => { usePreviewClock.getState().stop(); preview.toggle(block); }} />
        {mainIndex >= 0 ? (
          <>
            <Action icon="chevron-back" label={t('action.left')} disabled={mainIndex === 0} onPress={() => editor.moveMain(selected.key, mainIndex - 1)} />
            <Action icon="chevron-forward" label={t('action.right')} disabled={mainIndex === editor.main.items.length - 1}
              onPress={() => editor.moveMain(selected.key, mainIndex + 1)} />
          </>
        ) : (
          <>
            <Action icon="chevron-back" label={t('action.minus', { sec: NUDGE_SECONDS })} disabled={from === 0} onPress={() => editor.nudge(selected.key, -NUDGE_SECONDS)} />
            <Action icon="chevron-forward" label={t('action.plus', { sec: NUDGE_SECONDS })} onPress={() => editor.nudge(selected.key, NUDGE_SECONDS)} />
          </>
        )}
        <Action icon="ear-outline" label={t('blockSound.button')} active={soundOpen} onPress={() => setSoundOpen((o) => !o)} testID="action-sound" />
        <Action icon="trash-outline" label={t('action.remove')} danger onPress={() => editor.remove(selected.key)} testID="action-remove" />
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
      <View style={styles.soundRow}>
        <Text style={styles.soundLabel}>{t('blockSound.position')}</Text>
        {PAN_OPTIONS.map((o) => (
          <Chip key={o.key} small label={t(`blockSound.${o.key}`)} active={pan === o.value} onPress={() => onChange({ pan: o.value })} testID={`pan-${o.key}`} />
        ))}
      </View>
      <View style={styles.soundRow}>
        <Text style={styles.soundLabel}>{t('blockSound.size')}</Text>
        {VOLUME_OPTIONS.map((v) => (
          <Chip key={v} small label={t(`blockSound.v${v}`)} active={volume === v} onPress={() => onChange({ volume: v })} testID={`vol-${v}`} />
        ))}
      </View>
      {pan !== 0 ? <Text style={styles.soundNote}>{t('blockSound.note')}</Text> : null}
    </View>
  );
}

function Action({ icon, label, onPress, primary, danger, disabled, active, testID }: {
  icon: IconName; label: string; onPress: () => void; primary?: boolean; danger?: boolean; disabled?: boolean; active?: boolean; testID?: string;
}) {
  const color = primary ? '#fff' : danger ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} testID={testID}
      accessibilityState={active === undefined ? undefined : { expanded: active }}
      style={({ pressed }) => [styles.action, primary && styles.primary, active && styles.active, (pressed || disabled) && { opacity: disabled ? 0.3 : 0.75 }]}
    >
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { ...plate, padding: space.md, gap: space.sm },
  hintPanel: { paddingVertical: space.sm },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  hintStrong: { color: colors.text, fontWeight: '600' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 3 },
  title: { color: colors.text, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  time: { color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  close: { marginLeft: 'auto', padding: 2 },
  warn: { color: colors.warn, fontSize: 12 },
  row: { flexDirection: 'row', gap: 6 },
  action: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.cardActive },
  primary: { backgroundColor: colors.primary },
  active: { borderWidth: 1, borderColor: colors.primary },
  sound: { gap: 6, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  soundRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  soundLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', minWidth: 56 },
  soundNote: { color: colors.faint, fontSize: 11, lineHeight: 16 },
  actionText: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
