import { Animated, StyleSheet, View } from 'react-native';
import { GlassBlock } from '@/components/brand/GlassBlock';
import { formatDuration } from '@/lib/format';
import { studsOf } from '@/lib/glass';
import { glow } from '@/theme';
import { Bubble } from './Board';
import { dragMotion, RISE, useDrag } from './drag';
import { useTranslation } from 'react-i18next';

/**
 * 끄는 동안 손가락을 따라다니는 블록: 들고 있는 동안 불이 켜지고, 얹을 자리면 그 시각이 보임. origin: 이 컴포넌트를 담은 화면의 window 좌표.
 * 위치·기울기·들어 올림은 Animated 값으로만 바뀌어서 손가락을 바로바로 따라감 (다시 그리기 없음)
 */
export function DragGhost({ origin, u }: { origin: { x: number; y: number }; u: number }) {
  const { t } = useTranslation();
  const source = useDrag((s) => s.source);
  const grabX = useDrag((s) => s.grabX);
  const grabY = useDrag((s) => s.grabY);
  const at = useDrag((s) => (s.preview?.row === 'mix' ? s.preview.start : null));
  if (!source) return null;

  const { block } = source;
  const n = studsOf(block.duration);
  const { pos, lift, tilt } = dragMotion;
  const translateX = Animated.add(pos.x, -(origin.x + grabX));
  const translateY = Animated.add(pos.y, -(origin.y + grabY));
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });
  const rotate = tilt.interpolate({ inputRange: [-10, 10], outputRange: ['-10deg', '10deg'] });
  // 들어 올리면 살짝 위로 떠서 손가락에 가려지지 않음
  const rise = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -RISE] });

  return (
    <Animated.View style={[styles.ghost, { transform: [{ translateX }, { translateY }, { translateY: rise }, { rotate }, { scale }] }]} testID="drag-ghost">
      <View style={[styles.shadow, { width: n * u - 6 }]} />
      <GlassBlock category={block.category} cover={block.design?.coverUrl} n={n} u={u} on={0.95}>
        {at !== null ? <Bubble text={t('board.fromTime', { time: formatDuration(at) })} up={0.95 * u} /> : null}
      </GlassBlock>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ghost: { position: 'absolute', left: 0, top: 0, zIndex: 100, pointerEvents: 'none' },
  shadow: { position: 'absolute', left: 3, top: 3, bottom: 3, boxShadow: glow.shadow },
});
