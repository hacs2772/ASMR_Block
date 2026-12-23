import { useState } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { formatDuration } from '@/lib/format';
import { colors, glow } from '@/theme';

/** 재생 위치 줄: 지나온 곳에 불빛이 들고, 끌거나 누르면 그 시간으로 (끄는 동안은 손가락을 따라가고, 놓을 때 옮김) */
export function SeekLine({ value, max, onSeek, disabled, label }: { value: number; max: number; onSeek: (seconds: number) => void; disabled?: boolean; label: string }) {
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const timeAt = (x: number) => (width > 0 ? Math.min(1, Math.max(0, x / width)) * max : 0);
  const pan = usePanGesture({
    runOnJS: true, enabled: !disabled, minDistance: 3,
    onUpdate: (e) => setDrag(timeAt(e.x)),
    onDeactivate: (e) => onSeek(timeAt(e.x)),
    onFinalize: () => setDrag(null),
  });
  const tap = useTapGesture({ runOnJS: true, enabled: !disabled, onActivate: (e) => onSeek(timeAt(e.x)) });
  const gesture = useCompetingGestures(pan, tap);
  const shown = drag ?? value;
  const ratio = max > 0 ? Math.min(1, shown / max) : 0;
  const onAction = (e: AccessibilityActionEvent) => onSeek(Math.min(max, Math.max(0, value + (e.nativeEvent.actionName === 'increment' ? 10 : -10))));
  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.wrap} collapsable={false} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="player-seek"
        accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
        aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(shown)} aria-valuetext={formatDuration(shown)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={onAction}>
        <View style={styles.line}><View style={[styles.lit, { width: `${ratio * 100}%` }]} /></View>
        {!disabled && <View style={[styles.knob, { left: ratio * width - 6.5 }]} />}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 40, justifyContent: 'center' },
  line: { height: 3, borderRadius: 2, backgroundColor: colors.hairStrong },
  lit: { height: 3, borderRadius: 2, backgroundColor: colors.primary, boxShadow: glow.line },
  knob: { position: 'absolute', top: 13.5, width: 13, height: 13, borderRadius: 7, backgroundColor: colors.knobOn, boxShadow: glow.head, pointerEvents: 'none' },
});
