import { useQuery } from '@tanstack/react-query';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BlockLoader } from '@/components/BlockLoader';
import { playlistApi } from '@/api/endpoints';
import { canDownload, listSaved, localUriOfSaved, type SavedTrack } from '@/audio/downloads';
import { usePlayer } from '@/audio/PlayerProvider';
import { BenchThumb } from '@/components/brand/Bench';
import { ComboRow, openCombo } from '@/components/ComboCard';
import { playingArt } from '@/components/MiniPlayer';
import { TriggerPicker } from '@/components/tingle/TriggerPicker';
import { Button, EmptyState, SectionTitle, TextButton } from '@/components/ui';
import { formatMinutes } from '@/lib/format';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

const openEditor = (id: string) => router.push({ pathname: '/editor/[id]', params: { id } });

/** 만들기: 새 조합 (+ 트리거로 빠르게 시작) + 내 조합 + 휴대폰에 저장한 완성본(오프라인) */
export default function LibraryScreen() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const beta = useBetaOpen();
  const mine = useQuery({ queryKey: ['playlists', 'mine'], queryFn: playlistApi.mine, enabled: status === 'signedIn' });
  const [saved, setSaved] = useState<SavedTrack[]>([]);
  const [quickOpen, setQuickOpen] = useState(false);
  const player = usePlayer();

  useFocusEffect(useCallback(() => {
    listSaved().then(setSaved);
  }, []));

  if (status !== 'signedIn') {
    return (
      <View style={[styles.screen, styles.inset]}>
        <EmptyState title={t('library.loginTitle')} message={t('library.loginBody')}>
          <BetaLoginButton style={{ marginTop: space.lg }} />
          <Button title={t('library.login')} variant={beta ? 'secondary' : 'primary'} onPress={() => router.push('/login')} style={{ marginTop: space.md }} />
        </EmptyState>
      </View>
    );
  }

  const playSaved = (track: SavedTrack) => {
    player.play({ ...track, uri: localUriOfSaved(track), isLocal: true });
    router.push({ pathname: '/player/[id]', params: { id: String(track.playlistId), offline: '1' } });
  };
  const combos = mine.data?.content ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={mine.isRefetching} onRefresh={() => void mine.refetch()} tintColor={colors.muted} />}
    >
      <View style={styles.inset}>
        <Text style={styles.lead}>{t('library.lead')}</Text>
        <Button title={t('library.newCombo')} onPress={() => openEditor('new')} style={{ marginTop: 18 }} testID="new-playlist" />
        {/* 트리거로 빠르게 시작: 좋아하는 소리에 불을 켜면 무료 블록으로 첫 조합을 쌓아 줌 (접어 둠) */}
        <TextButton title={t(quickOpen ? 'library.quickClose' : 'library.quickTitle')} onPress={() => setQuickOpen((v) => !v)} style={{ marginTop: 6 }} testID="quick-start" />
      </View>
      {quickOpen && <TriggerPicker />}

      {canDownload && saved.length > 0 && (
        <View style={[styles.section, styles.inset]}>
          <SectionTitle>{t('library.saved')}</SectionTitle>
          {saved.map((track) => (
            <Pressable key={track.playlistId} onPress={() => playSaved(track)} style={styles.savedRow} accessibilityRole="button" accessibilityLabel={t('combo.playA11y', { title: track.title })}>
              <BenchThumb combo={playingArt(track)} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.savedTitle} numberOfLines={2}>{track.title}</Text>
                <Text style={styles.savedLine}>{t('combo.loop', { length: formatMinutes(track.duration) })}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      <View style={[styles.section, styles.inset]}>
        <SectionTitle>{t('library.mine')}</SectionTitle>
        {mine.isLoading ? <BlockLoader size="small" />
          : mine.isError ? <EmptyState title={t('errors.offline')} message={(mine.error as Error).message} style={styles.short} />
            : combos.length === 0 ? <Text style={styles.empty}>{t('library.emptyBody')}</Text>
              : combos.map((p) => <ComboRow key={p.id} playlist={p} onPress={() => openCombo(p.id)} onEdit={() => openEditor(String(p.id))} />)}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 48 },
  inset: { paddingHorizontal: space.page },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  section: { marginTop: 40 },
  short: { paddingTop: 0 },
  empty: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border },
  savedTitle: { color: colors.text, fontSize: 17, lineHeight: 23, fontWeight: '500', letterSpacing: -0.2 },
  savedLine: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 2 },
});
