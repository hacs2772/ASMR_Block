import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { usePlayer, type NowPlaying } from '@/audio/PlayerProvider';
import { BenchThumb, type BenchArt } from '@/components/brand/Bench';
import { useFlicker } from '@/components/brand/light';
import { LightBar, PlayButton } from '@/components/ui';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 나무판 그림: 저장해 둔 것이 없으면(예전에 휴대폰에 저장한 조합) 색만으로 */
export const playingArt = (track: Pick<NowPlaying, 'art' | 'colors'>): BenchArt => track.art ?? { main: track.colors.map((color) => ({ color, duration: 180 })), mix: [] };

/** 탭 화면 아래에 떠 있는 작은 플레이어: 지금 듣는 조합의 불빛. 누르면 전체 플레이어로 */
export function MiniPlayer() {
  const { nowPlaying } = usePlayer();
  return nowPlaying ? <Playing track={nowPlaying} /> : null;
}

function Playing({ track }: { track: NowPlaying }) {
  const { t } = useTranslation();
  const { status, lost, toggle } = usePlayer();
  const light = useFlicker(status.playing, 0.4);
  const progress = status.duration > 0 ? status.currentTime / status.duration : 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('common.openPlayer', { title: track.title })}
      onPress={() => router.push({ pathname: '/player/[id]', params: { id: String(track.playlistId) } })} style={styles.wrap} testID="mini-player">
      <LightBar ratio={progress} style={styles.bar} />
      <View style={styles.row}>
        <BenchThumb combo={playingArt(track)} u={9} width={76} height={48} on={light} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} numberOfLines={1}>{track.title}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{lost ? t('player.lost') : track.subtitle}</Text>
        </View>
        <PlayButton playing={status.playing} size={44} onPress={toggle} label={status.playing ? t('common.pause') : t('common.play')} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.bg },
  bar: { height: 2, borderRadius: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.page, paddingVertical: 10 },
  title: { color: colors.text, fontSize: 16, lineHeight: 21, fontWeight: '500' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 19 },
});
