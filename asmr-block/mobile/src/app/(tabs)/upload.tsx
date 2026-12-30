import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { requestApi } from '@/api/endpoints';
import type { SoundRequest } from '@/api/types';
import { Text } from '@/components/AppText';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { SingleShelf } from '@/components/BlockShelf';
import { Button, TextButton } from '@/components/ui';
import { LargeTitle, useTabScroll } from '@/components/TabScreen';
import { MyUploads } from '@/components/upload/MyUploads';
import { UploadForm } from '@/components/upload/UploadForm';
import { WantedSounds } from '@/components/upload/WantedSounds';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 로그인 전에 선반에 놓아 두는 블록 (보기만) */
const SAMPLE = { duration: 240, category: { code: 'scratch.mic', groupCode: 'scratch' }, design: null } as never;

/**
 * 블록 판매 (크리에이터): 내 트리거 녹음을 블록으로 올리기 → 요즘 듣고 싶어 하는 소리 → 내가 올린 블록(통계 · 수익 · 고치기).
 * 올린 블록은 관리자 검수 뒤 상점에 나옴 (웹 pages/SellPage.jsx와 같은 순서)
 */
export default function UploadScreen() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const beta = useBetaOpen();
  const queryClient = useQueryClient();
  // 요청판의 "녹음해서 올리기"로 왔으면 그 요청에 답하기 (승인되면 '나도'를 누른 사람들에게 알림)
  const [answering, setAnswering] = useState<SoundRequest | null>(null);
  const [groupId, setGroupId] = useState<number | null>(null);
  const params = useLocalSearchParams<{ request?: string }>();
  const { ref: scrollRef, top, scroll } = useTabScroll('upload');
  const formY = useRef(0);
  // 올리고 나면 방금 올린 블록(검수 중)이 보이게
  const mineY = useRef(0);
  const showMine = () => {
    // 쓰던 칸(파형 · 사진)이 비워지며 화면이 짧아진 다음에
    setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, mineY.current - top - 16), animated: true }), 350);
  };
  const answer = (r: SoundRequest) => {
    setAnswering(r);
    if (r.category && groupId === null) setGroupId(r.category.id);
    scrollRef.current?.scrollTo({ y: Math.max(0, formY.current - top - 16), animated: true });
  };
  useEffect(() => {
    const id = Number(params.request);
    if (!id || status !== 'signedIn') return;
    router.setParams({ request: undefined });
    requestApi.get(id).then(answer).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.request, status]);
  const pull = usePullRefresh(() => Promise.all(['my-uploads', 'earnings', 'sound-requests'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))));

  const head = (
    <>
    <LargeTitle>{t('nav.sellTitle')}</LargeTitle>
    <View style={styles.pad}>
      <Text style={styles.lead}>{t('upload.lead')}</Text>
      <TextButton title={t('recLink.title')} role="link" onPress={() => router.push('/recording-guide')} testID="upload-recording-guide" />
    </View>
    </>
  );

  if (status !== 'signedIn') {
    return (
      <ScrollView ref={scrollRef} {...scroll} style={styles.screen}>
        {head}
        <SingleShelf block={SAMPLE} u={52} on={0.92}>
          <Text style={styles.sampleTitle}>{t('upload.sampleTitle')}</Text>
          <Text style={styles.sampleMeta}>{t('upload.sampleMeta')}</Text>
        </SingleShelf>
        <View style={[styles.pad, { marginTop: 34 }]}>
          <BetaLoginButton />
          <Button title={t('upload.login')} variant={beta ? 'secondary' : 'primary'} onPress={() => router.push('/login')} style={{ marginTop: 12 }} />
        </View>
      </ScrollView>
    );
  }
  return (
    <ScrollView ref={scrollRef} {...scroll} style={styles.screen} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl {...pull} progressViewOffset={top} />}>
      {head}
      <View style={{ marginTop: 14 }} onLayout={(e) => { formY.current = e.nativeEvent.layout.y; }}>
        <UploadForm answering={answering} onAnswerEnd={() => setAnswering(null)} onUploaded={showMine} groupId={groupId} setGroupId={setGroupId} />
      </View>
      <WantedSounds onAnswer={answer} />
      <View style={{ marginTop: 60 }} onLayout={(e) => { mineY.current = e.nativeEvent.layout.y; }}><MyUploads /></View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: space.page },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 25, marginBottom: 4 },
  sampleTitle: { color: colors.text, fontSize: 16, lineHeight: 23, fontWeight: '500' },
  sampleMeta: { color: colors.muted, fontSize: 15, lineHeight: 22 },
});
