import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { listSaved, localUriOfSaved, type SavedTrack } from '@/audio/downloads';
import { usePlayer } from '@/audio/PlayerProvider';
import { Text } from '@/components/AppText';
import { BenchThumb } from '@/components/brand/Bench';
import { playingArt } from '@/components/MiniPlayer';
import { SectionTitle } from '@/components/ui';
import { formatMinutes } from '@/lib/format';
import { useAuth } from '@/store/auth';
import { colors } from '@/theme';

/** 휴대폰에 저장한 조합: 인터넷 없이도 누르면 바로 들을 수 있음 (저장한 것이 없으면 안 보임) */
export function SavedCombos({ style }: { style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const player = usePlayer();
  const [tracks, setTracks] = useState<SavedTrack[]>([]);
  useFocusEffect(useCallback(() => { listSaved().then(setTracks); }, []));
  // 한 휴대폰을 둘이 쓰면 자기가 저장한 것만 (내 정보를 못 받은 채로 켰으면 다 보여 줌: 인터넷 없이도 듣게)
  const userId = useAuth((s) => s.user?.id);
  const saved = tracks.filter((track) => !userId || !track.userId || track.userId === userId);
  if (saved.length === 0) return null;

  const play = (track: SavedTrack) => {
    player.play({ ...track, uri: localUriOfSaved(track), isLocal: true });
    router.push({ pathname: '/player/[id]', params: { id: String(track.playlistId), offline: '1' } });
  };
  return (
    <View style={style}>
      <SectionTitle>{t('library.saved')}</SectionTitle>
      {saved.map((track) => (
        <Pressable key={track.playlistId} onPress={() => play(track)} style={styles.row} accessibilityRole="button" accessibilityLabel={t('combo.playA11y', { title: track.title })}>
          <BenchThumb combo={playingArt(track)} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.title} numberOfLines={2}>{track.title}</Text>
            <Text style={styles.line}>{t('combo.loop', { length: formatMinutes(track.duration) })}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border },
  title: { color: colors.text, fontSize: 17, lineHeight: 23, fontWeight: '500', letterSpacing: -0.2 },
  line: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 2 },
});
