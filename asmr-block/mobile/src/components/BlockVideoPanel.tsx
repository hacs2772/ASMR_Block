import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useMemo, useRef } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import type { PlaylistDetail } from '@/api/types';
import { seekVideo } from '@/audio/playerControls';
import { photoImages } from '@/components/brand/glassImages';
import { photoOf } from '@/lib/glass';
import { slotAt } from '@/lib/videoSlot';
import { colors, radius } from '@/theme';
import { useTranslation } from 'react-i18next';

/**
 * "영상도 같이 보기": 지금 나오는 블록의 영상을 소리 없이 (소리는 완성본).
 * 영상이 없는 블록이면 그 블록 사진을 크게. "진짜 그 장면이구나" 하는 용도라 가볍게 (웹 BlockVideoPanel과 같음)
 */
export function BlockVideoPanel({ playlist, position, playing }: { playlist: PlaylistDetail; position: number; playing: boolean }) {
  const { t } = useTranslation();
  const cycle = Math.max(1, playlist.totalDuration);
  const at = position % cycle;
  const slot = useMemo(() => slotAt(playlist, at), [playlist, at]);
  const url = slot?.item.design?.videoUrl ?? null;
  const offset = slot ? at - slot.start : 0;
  const player = useVideoPlayer(null, (v) => {
    v.muted = true;
    v.loop = true;
    v.audioMixingMode = 'mixWithOthers';
  });
  const loaded = useRef<string | null>(null);

  // 블록이 바뀌면 그 블록 영상으로, 소리와 2초 넘게 어긋나면 맞춤 (영상이 블록보다 짧으면 되풀이)
  useEffect(() => {
    if (!url) {
      player.pause();
      loaded.current = null;
      return;
    }
    if (loaded.current !== url) {
      loaded.current = url;
      void player.replaceAsync(url).then(() => seekVideo(player, offset)).catch(() => undefined);
    } else {
      const d = player.duration > 0 ? player.duration : Infinity;
      const expected = offset % d;
      if (Math.abs(player.currentTime - expected) > 2) seekVideo(player, expected);
    }
    if (playing) player.play();
    else player.pause();
  }, [url, offset, playing, player]);

  if (!slot) return null;
  const { item } = slot;
  const cover = item.design?.coverUrl;
  return (
    <View style={styles.panel} testID="video-panel">
      {url ? <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
        : <Image source={cover ? { uri: cover } : photoImages[photoOf(item.category)]} resizeMode="cover" fadeDuration={250} style={styles.still} />}
      <View style={styles.caption}>
        <Text style={styles.now} numberOfLines={1}>{t('videoPanel.now', { title: item.title })}</Text>
        {!url && <Text style={styles.why}>{item.design?.hasVideo ? t('videoPanel.locked') : t('videoPanel.soundOnly')}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { aspectRatio: 16 / 9, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.plate },
  still: { width: '100%', height: '100%', opacity: 0.62 },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.shade, paddingHorizontal: 14, paddingVertical: 9 },
  now: { color: colors.text, fontSize: 15, lineHeight: 20 },
  why: { color: colors.muted, fontSize: 14, lineHeight: 19 },
});
