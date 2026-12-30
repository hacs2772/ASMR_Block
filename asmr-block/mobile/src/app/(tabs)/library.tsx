import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { queries } from '@/api/queries';
import { Text } from '@/components/AppText';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { BlockLoader } from '@/components/BlockLoader';
import { ComboRow, openCombo } from '@/components/ComboCard';
import { SavedCombos } from '@/components/SavedCombos';
import { LargeTitle, useTabScroll } from '@/components/TabScreen';
import { TriggerPicker } from '@/components/tingle/TriggerPicker';
import { Button, EmptyState, SectionTitle, TextButton } from '@/components/ui';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

const openEditor = (id: string) => router.push({ pathname: '/editor/[id]', params: { id } });

/** 만들기: 새 조합 (+ 트리거로 빠르게 시작) + 내 조합 + 휴대폰에 저장한 완성본(오프라인) */
export default function LibraryScreen() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const guest = useAuth((s) => !!s.user?.guest);
  const beta = useBetaOpen();
  const mine = useQuery({ ...queries.myCombos, enabled: status === 'signedIn' });
  const pull = usePullRefresh(() => mine.refetch());
  const { ref, top, scroll, still } = useTabScroll('library');
  const [quickOpen, setQuickOpen] = useState(false);

  if (status !== 'signedIn') {
    return (
      <View style={[styles.screen, still]}>
        <LargeTitle>{t('nav.editTitle')}</LargeTitle>
        <EmptyState style={[styles.inset, styles.short]} title={t('library.loginTitle')} message={t('library.loginBody')}>
          <BetaLoginButton style={{ marginTop: space.lg }} />
          <Button title={t('library.login')} variant={beta ? 'secondary' : 'primary'} onPress={() => router.push('/login')} style={{ marginTop: space.md }} />
        </EmptyState>
      </View>
    );
  }

  const combos = mine.data?.content ?? [];

  return (
    <ScrollView ref={ref} {...scroll} style={styles.screen} refreshControl={<RefreshControl {...pull} progressViewOffset={top} />}>
      <LargeTitle>{t('nav.editTitle')}</LargeTitle>
      <View style={styles.inset}>
        <Text style={styles.lead}>{t('library.lead')}</Text>
        <Button title={t('library.newCombo')} onPress={() => openEditor('new')} style={{ marginTop: 18 }} testID="new-playlist" />
        {/* 트리거로 빠르게 시작: 좋아하는 소리에 불을 켜면 무료 블록으로 첫 조합을 쌓아 줌 (접어 둠) */}
        <TextButton title={t(quickOpen ? 'library.quickClose' : 'library.quickTitle')} onPress={() => setQuickOpen((v) => !v)} style={{ marginTop: 6 }} testID="quick-start" />
      </View>
      {quickOpen && <TriggerPicker />}

      <SavedCombos style={[styles.section, styles.inset]} />

      <View style={[styles.section, styles.inset]}>
        <SectionTitle>{t('library.mine')}</SectionTitle>
        {/* 베타 손님은 이 기기에서만 볼 수 있음 → 이메일을 정해 두게 */}
        {guest && combos.length > 0 ? (
          <View style={styles.nudge} testID="claim-nudge">
            <Text style={styles.empty}>{t('claim.nudge')}</Text>
            <TextButton title={t('claim.title')} onPress={() => router.push({ pathname: '/profile', params: { claim: '1' } })} testID="claim-go" />
          </View>
        ) : null}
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
  inset: { paddingHorizontal: space.page },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  section: { marginTop: 40 },
  short: { paddingTop: 0 },
  nudge: { alignItems: 'flex-start', marginBottom: 14 },
  empty: { color: colors.muted, fontSize: 15, lineHeight: 23 },
});
