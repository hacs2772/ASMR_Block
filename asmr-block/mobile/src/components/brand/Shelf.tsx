import { memo, type ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { shelfImage } from './glassImages';

/** 선반 그림에서: 블록 위까지의 빈칸 · 블록 아래에서 이름표까지 · 그림 전체 높이 (칸) */
export const SHELF_TOP = 3.369;
export const SHELF_LABEL = 1.2;
const SHELF_HEIGHT = 6.35;

/** 벽에 달린 원목 선반 한 줄. 블록 바닥이 선반 위에 놓이고 이름표는 선반 아래 (벽과 나무는 가만히 있고 안의 블록만 넘어감) */
export const Shelf = memo(function Shelf({ u, width, children, style }: { u: number; width: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const tiles = Math.ceil(width / (20 * u));
  return (
    <View style={[styles.shelf, style]}>
      <View style={styles.back}>
        {Array.from({ length: tiles }, (_, k) => (
          <Image key={k} source={shelfImage} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: k * 20 * u, top: 0, width: 20 * u, height: SHELF_HEIGHT * u }} />
        ))}
      </View>
      {children}
    </View>
  );
});

const styles = StyleSheet.create({
  shelf: { overflow: 'hidden' },
  back: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, pointerEvents: 'none' },
});
