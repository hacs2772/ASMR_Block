import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { usePlayer, type NowPlaying } from '@/audio/PlayerProvider';
import { BenchThumb, type BenchArt } from '@/components/brand/Bench';
import { useFlicker } from '@/components/brand/light';
import { Frost } from '@/components/Frost';
import { LightBar, PlayButton } from '@/components/ui';
import { colors, glow } from '@/theme';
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
      onPress={() => router.push({ pathname: '/player/[id]', params: { id: String(track.playlistId) } })} style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.8 }]} testID="mini-player">
      <Frost />
      <View style={styles.row}>
        <BenchThumb combo={playingArt(track)} u={9} width={70} height={44} on={light} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} numberOfLines={1}>{track.title}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{lost ? t('player.lost') : track.subtitle}</Text>
        </View>
        <PlayButton playing={status.playing} size={42} onPress={toggle} label={status.playing ? t('common.pause') : t('common.play')} />
      </View>
      <LightBar ratio={progress} style={styles.bar} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 10, marginBottom: 8, borderRadius: 15, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairStrong, boxShadow: glow.shadow },
  bar: { height: 2, borderRadius: 1, marginHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 10, paddingRight: 11, paddingVertical: 8 },
  title: { color: colors.text, fontSize: 15, lineHeight: 20, fontWeight: '500' },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 18 },
});
