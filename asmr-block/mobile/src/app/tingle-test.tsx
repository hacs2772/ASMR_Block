import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { playlistApi, tingleApi } from '@/api/endpoints';
import type { TingleTestItem } from '@/api/types';
import { usePlayer } from '@/audio/PlayerProvider';
import { BlockLoader } from '@/components/BlockLoader';
import { ResultBench, TestBench } from '@/components/tingle/TestBench';
import { Button, EmptyState, LightBar, TextButton } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { categoryName, shortName } from '@/lib/labels';
import { shareLink, shareLinks } from '@/lib/share';
import {
  answerList, joinNames, okayCodes, parseResult, resultCodes, SCORE, TEST_SECONDS, testMinutes, typeName, type Answers,
} from '@/lib/tingleTest';
import { useAuth } from '@/store/auth';
import { colors, display, space } from '@/theme';

/**
 * 팅글 찾기 테스트 (V26, 웹 /tingle-test와 같음): 트리거 묶음마다 블록 하나를 10초씩 들어 보고
 * 팅글 와요 / 괜찮아요 / 별로예요 → 나의 팅글 유형 + 이걸로 바로 듣기 + 결과 공유.
 * 친구 결과(r=rain,tap)로 오면 먼저 보여 줌. 로그인했으면 답을 내 취향에 저장
 */
export default function TingleTestScreen() {
  const { t, i18n } = useTranslation();
  const params = useLocalSearchParams<{ r?: string }>();
  const friend = useMemo(() => parseResult(params.r), [params.r]);
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const queryClient = useQueryClient();
  const main = usePlayer();
  const audio = useAudioPlayer(null);
  const status = useAudioPlayerStatus(audio);
  // 듣다가 앱을 나갔다 와도 들려주던 블록이 바뀌지 않게 이 화면에서는 한 번만 받음
  const query = useQuery({ queryKey: ['tingle-test', i18n.language], queryFn: tingleApi.test, staleTime: Infinity });
  const [step, setStep] = useState(-1); // -1 = 처음 화면, 0..n-1 = 듣는 중, n = 결과
  const [answers, setAnswers] = useState<Answers>({});
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => query.data ?? [], [query.data]);
  const total = list.length;
  const byCode = useMemo(() => Object.fromEntries(list.map((i) => [i.code, i])), [list]);
  const nameOf = (code: string) => categoryName(code, byCode[code]?.name ?? '');
  const progress = Math.min(1, status.currentTime / TEST_SECONDS);

  // 10초가 지나면 멈춤, 화면을 떠나면 멈춤
  useEffect(() => {
    if (status.playing && status.currentTime >= TEST_SECONDS) audio.pause();
  }, [status.playing, status.currentTime, audio]);
  useFocusEffect(useCallback(() => () => audio.pause(), [audio]));

  const play = (index: number) => {
    const item = list[index];
    if (!item?.block.previewUrl) return;
    main.pause();
    audio.replace(item.block.previewUrl);
    audio.play();
  };

  const start = () => {
    setAnswers({});
    setSaved(false);
    setStep(0);
    play(0);
  };

  const save = async (final: Answers) => {
    if (!useAuth.getState().user) return;
    try {
      await tingleApi.saveTest(answerList(list, final));
      setSaved(true);
      // 추천(내 취향 블록·조합)을 새로 받음
      void queryClient.invalidateQueries({ queryKey: ['blocks', 'forYou'] });
      void queryClient.invalidateQueries({ queryKey: ['playlists', 'combos', 'forYou'] });
    } catch {
      // 저장이 안 돼도 결과는 보여 줌
    }
  };

  const finish = (final: Answers) => {
    audio.pause();
    if (!Object.keys(final).length) {
      setStep(-1);
      return;
    }
    setStep(total);
    void save(final);
  };

  const answer = (score: number) => {
    const item = list[step];
    if (!item) return;
    const next = { ...answers, [item.code]: score };
    setAnswers(next);
    if (step + 1 < total) {
      setStep(step + 1);
      play(step + 1);
    } else {
      finish(next);
    }
  };

  const codes = step >= total && total > 0 ? resultCodes(list, answers) : [];
  const names = joinNames(codes.map(nameOf));
  const type = codes.length ? typeName(codes[0], nameOf(codes[0])) : '';

  // 이걸로 바로 듣기: 로그인 안 했으면 로그인(베타로 시작)부터 → 답 저장 → 첫 조합 바로 만들기 → 플레이어
  const listen = async () => {
    if (!codes.length || busy) return;
    if (!signedIn) {
      router.push('/login');
      return;
    }
    setBusy(true);
    try {
      if (!saved) await save(answers);
      const title = i18n.language === 'en' ? t('trigger.comboTitle', { names: codes.map((c) => shortName(nameOf(c))).join(', ') }).slice(0, 100) : undefined;
      const combo = await playlistApi.quickStart(codes, 60, title);
      void queryClient.invalidateQueries({ queryKey: ['playlists'] });
      void queryClient.invalidateQueries({ queryKey: ['library'] });
      router.push({ pathname: '/player/[id]', params: { id: String(combo.id) } });
    } catch (e) {
      notify(t('trigger.buildFailed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const share = () => void shareLink(t('tingleTest.shareTitle', { type }), shareLinks.tingle(codes), t('tingleTest.shareText', { names }));

  const header = <Stack.Screen options={{ title: '' }} />;
  if (query.isLoading) return <View style={styles.screen}>{header}<BlockLoader style={{ marginTop: 60 }} label={t('tingleTest.loading')} /></View>;
  if (query.isError) {
    return <View style={styles.screen}>{header}<EmptyState title={t('tingleTest.failed')} message={(query.error as Error).message} style={styles.inset} /></View>;
  }

  // ---------- 듣는 중 ----------
  if (step >= 0 && step < total) {
    const item = list[step];
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} testID="tingle-step">
        {header}
        <View style={[styles.inset, styles.stepHead]}>
          <Text style={styles.count} testID="tingle-count">{t('tingleTest.step', { n: step + 1, total })}</Text>
          <TextButton title={t('tingleTest.stop')} onPress={() => finish(answers)} color={colors.muted} testID="tingle-stop" />
        </View>
        <TestBench items={list} step={step} answers={answers} playing={status.playing} />
        <View style={[styles.inset, { marginTop: 26 }]}>
          <Text style={[styles.title, styles.middle]} accessibilityRole="header" testID="tingle-name">{nameOf(item.code)}</Text>
          <Text style={[styles.by, styles.middle]} numberOfLines={1}>{item.block.title}, @{item.block.uploader.nickname}</Text>
          <View style={styles.progress}>
            <LightBar ratio={progress} style={{ flex: 1 }} />
            <TextButton title={t('tingleTest.replay')} onPress={() => play(step)} color={colors.muted} />
          </View>
          <View style={styles.answers}>
            <Button title={t('tingleTest.yes')} onPress={() => answer(SCORE.YES)} style={styles.answer} testID="tingle-yes" />
            <Button title={t('tingleTest.okay')} variant="secondary" onPress={() => answer(SCORE.OKAY)} style={styles.answer} testID="tingle-okay" />
            <Button title={t('tingleTest.no')} variant="secondary" onPress={() => answer(SCORE.NO)} style={styles.answer} testID="tingle-no" />
          </View>
        </View>
      </ScrollView>
    );
  }

  // ---------- 결과 ----------
  if (step >= total && total > 0) {
    const okay = okayCodes(list, answers);
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {header}
        {codes.length ? (
          <View testID="tingle-result">
            <View style={styles.inset}>
              <Text style={styles.title} accessibilityRole="header" testID="tingle-type">{type}</Text>
              <Text style={styles.lead} testID="tingle-likes">{t('tingleTest.likes', { names })}</Text>
            </View>
            <View style={{ marginTop: 14 }}><ResultBench items={codes.map((c) => byCode[c])} /></View>
            <View style={[styles.inset, { marginTop: 26 }]}>
              <Button title={busy ? t('tingleTest.building') : t('tingleTest.listen')} onPress={() => void listen()} loading={busy} testID="tingle-listen" />
              <View style={styles.links}>
                <TextButton title={t('tingleTest.share')} onPress={share} testID="tingle-share" />
                <TextButton title={t('tingleTest.retry')} onPress={start} testID="tingle-retry" />
              </View>
              {okay.length > 0 ? <Text style={styles.small}>{t('tingleTest.alsoOkay', { names: joinNames(okay.map(nameOf)) })}</Text> : null}
              <Text style={[styles.small, { marginTop: 2 }]} testID="tingle-saved">{saved ? t('tingleTest.saved') : !signedIn ? t('tingleTest.guestNote') : ''}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.inset} testID="tingle-none">
            <Text style={styles.title} accessibilityRole="header">{t('tingleTest.noneTitle')}</Text>
            <Text style={styles.lead}>{t('tingleTest.noneLead')}</Text>
            <Button title={t('tingleTest.toShop')} onPress={() => router.navigate('/explore')} style={{ marginTop: 26 }} />
            <TextButton title={t('tingleTest.retry')} onPress={start} style={{ marginTop: 8 }} testID="tingle-retry" />
          </View>
        )}
      </ScrollView>
    );
  }

  // ---------- 처음 화면 (친구 결과로 왔으면 그것 먼저) ----------
  const friendItems = friend.map((c) => byCode[c]).filter((i): i is TingleTestItem => !!i);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {header}
      {friendItems.length > 0 ? (
        <View style={{ marginBottom: 40 }} testID="tingle-friend">
          <View style={styles.inset}>
            <Text style={styles.friend}>{t('tingleTest.friendTitle', { names: joinNames(friendItems.map((i) => nameOf(i.code))) })}</Text>
            <Text style={styles.lead}>{t('tingleTest.friendLead')}</Text>
          </View>
          <View style={{ marginTop: 12 }}><ResultBench items={friendItems} /></View>
        </View>
      ) : null}
      <View testID="tingle-intro">
        <View style={styles.inset}>
          <Text style={friendItems.length ? styles.friend : styles.title} accessibilityRole="header">{t('tingleTest.title')}</Text>
          <Text style={styles.lead}>{total > 0 ? t('tingleTest.lead') : t('tingleTest.empty')}</Text>
        </View>
        {total > 0 && !friendItems.length ? <View style={{ marginTop: 14 }}><TestBench items={list} step={-1} answers={answers} playing={false} /></View> : null}
        <View style={[styles.inset, { marginTop: 26 }]}>
          <Button title={t('tingleTest.start')} onPress={start} disabled={total === 0} testID="tingle-start" />
          {total > 0 ? <Text style={styles.small}>{t('tingleTest.meta', { n: total, min: testMinutes(total) })}{'\n'}{t('tingleTest.headphones')}</Text> : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 12, paddingBottom: 48 },
  inset: { marginHorizontal: space.page },
  title: display(32),
  friend: display(24),
  middle: { textAlign: 'center' },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 25, marginTop: 12 },
  small: { color: colors.faint, fontSize: 14, lineHeight: 22, marginTop: 16 },
  stepHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  count: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  by: { color: colors.faint, fontSize: 15, lineHeight: 22, marginTop: 6 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 20 },
  answers: { flexDirection: 'row', gap: 8, marginTop: 18 },
  answer: { flex: 1, paddingHorizontal: 6 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, marginTop: 10 },
});
