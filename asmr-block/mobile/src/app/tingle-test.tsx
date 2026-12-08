import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { playlistApi, tingleApi } from '@/api/endpoints';
import type { TingleTestItem } from '@/api/types';
import { usePlayer } from '@/audio/PlayerProvider';
import { BlockLoader } from '@/components/BlockLoader';
import { Brick } from '@/components/editor/Brick';
import { Button, EmptyState, type IconName } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { categoryName } from '@/lib/labels';
import { shareLink, shareLinks } from '@/lib/share';
import {
  answerList, joinNames, okayCodes, parseResult, resultCodes, SCORE, TEST_SECONDS, testMinutes, typeName, type Answers,
} from '@/lib/tingleTest';
import { useAuth } from '@/store/auth';
import { colors, fonts, plate, space } from '@/theme';

const TOWER = [200, 160, 124];
const iconOf = (it: TingleTestItem): IconName => (it.icon && it.icon in Ionicons.glyphMap ? (it.icon as IconName) : 'musical-note');

/** 결과 블록 탑: 첫째(가장 팅글 오는) 트리거가 맨 아래 가장 넓게 (공유 카드 그림과 같은 모양) */
function BrickTower({ items, small }: { items: TingleTestItem[]; small?: boolean }) {
  const scale = small ? 0.5 : 1;
  return (
    <View style={{ flexDirection: 'column-reverse', alignItems: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {items.map((it, i) => (
        <Brick key={it.code} color={it.color} width={Math.round(TOWER[i] * scale)} height={Math.round(46 * scale)} icon={iconOf(it)} title="" />
      ))}
    </View>
  );
}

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
  const query = useQuery({ queryKey: ['tingle-test', i18n.language], queryFn: tingleApi.test });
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
      const title = i18n.language === 'en' ? t('trigger.comboTitle', { names: codes.map(nameOf).join(' · ') }).slice(0, 100) : undefined;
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

  const header = <Stack.Screen options={{ title: t('tingleTest.title') }} />;
  if (query.isLoading) return <View style={styles.screen}>{header}<BlockLoader style={{ marginTop: 60 }} /></View>;
  if (query.isError) {
    return <View style={styles.screen}>{header}<EmptyState icon="alert-circle-outline" title={t('tingleTest.failed')} message={(query.error as Error).message} /></View>;
  }

  // ---------- 듣는 중 ----------
  if (step >= 0 && step < total) {
    const item = list[step];
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {header}
        <View style={styles.card} testID="tingle-step">
          <View style={styles.stepHead}>
            <Text style={styles.count} testID="tingle-count">{t('tingleTest.step', { n: step + 1, total })}</Text>
            <View style={styles.dots}>
              {list.map((it, i) => (
                <View key={it.code} style={[styles.dot, i < step ? { backgroundColor: it.color } : i === step ? styles.dotNow : null]} />
              ))}
            </View>
            <Pressable onPress={() => finish(answers)} hitSlop={8} accessibilityRole="button" testID="tingle-stop">
              <Text style={styles.link}>{t('tingleTest.stop')}</Text>
            </Pressable>
          </View>

          <View style={styles.center}>
            <Brick color={item.color} width={220} height={70} icon={iconOf(item)} title="" />
            <Text style={styles.name} testID="tingle-name">{nameOf(item.code)}</Text>
            <Text style={styles.by} numberOfLines={1}>{item.block.title} · @{item.block.uploader.nickname}</Text>
            <View style={styles.track}><View style={[styles.bar, { width: `${progress * 100}%` }]} /></View>
            <Pressable onPress={() => play(step)} hitSlop={8} accessibilityRole="button" style={styles.replay}>
              <Ionicons name="refresh" size={14} color={colors.muted} />
              <Text style={styles.link}>{t('tingleTest.replay')}</Text>
            </Pressable>
          </View>

          <View style={styles.answers}>
            <Button title={t('tingleTest.yes')} onPress={() => answer(SCORE.YES)} style={styles.answer} compact testID="tingle-yes" />
            <Button title={t('tingleTest.okay')} variant="secondary" onPress={() => answer(SCORE.OKAY)} style={styles.answer} compact testID="tingle-okay" />
            <Button title={t('tingleTest.no')} variant="secondary" onPress={() => answer(SCORE.NO)} style={styles.answer} compact testID="tingle-no" />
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
          <View style={[styles.card, styles.center]} testID="tingle-result">
            <BrickTower items={codes.map((c) => byCode[c])} />
            <Text style={styles.type} testID="tingle-type">{type}</Text>
            <Text style={styles.lead} testID="tingle-likes">{t('tingleTest.likes', { names })}</Text>
            {okay.length > 0 ? <Text style={styles.small}>{t('tingleTest.alsoOkay', { names: joinNames(okay.map(nameOf)) })}</Text> : null}
            <View style={styles.buttons}>
              <Button title={busy ? t('tingleTest.building') : t('tingleTest.listen')} icon="play" onPress={() => void listen()} loading={busy}
                testID="tingle-listen" />
              <Button title={t('tingleTest.share')} icon="share-social-outline" variant="secondary" onPress={share} testID="tingle-share" />
            </View>
            <Pressable onPress={start} hitSlop={8} accessibilityRole="button" style={styles.replay} testID="tingle-retry">
              <Ionicons name="refresh" size={14} color={colors.muted} />
              <Text style={styles.link}>{t('tingleTest.retry')}</Text>
            </Pressable>
            <Text style={styles.small} testID="tingle-saved">{saved ? t('tingleTest.saved') : !signedIn ? t('tingleTest.guestNote') : ''}</Text>
          </View>
        ) : (
          <View style={[styles.card, styles.center]} testID="tingle-none">
            <Text style={styles.type}>{t('tingleTest.noneTitle')}</Text>
            <Text style={styles.lead}>{t('tingleTest.noneLead')}</Text>
            <View style={styles.buttons}>
              <Button title={t('tingleTest.toShop')} onPress={() => router.navigate('/explore')} />
              <Button title={t('tingleTest.retry')} icon="refresh" variant="secondary" onPress={start} testID="tingle-retry" />
            </View>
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
        <View style={[styles.card, styles.friend]} testID="tingle-friend">
          <BrickTower items={friendItems} small />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.friendTitle}>{t('tingleTest.friendTitle', { names: joinNames(friendItems.map((i) => nameOf(i.code))) })}</Text>
            <Text style={styles.small}>{t('tingleTest.friendLead')}</Text>
          </View>
        </View>
      ) : null}
      <View style={styles.card} testID="tingle-intro">
        <Text style={styles.title}>{t('tingleTest.title')}</Text>
        <Text style={styles.lead}>{t('tingleTest.lead')}</Text>
        {total > 0 ? (
          <>
            <View style={styles.mini} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {list.map((it) => <Brick key={it.code} color={it.color} width={40} height={24} icon={iconOf(it)} title="" />)}
            </View>
            <Text style={styles.small}>{t('tingleTest.meta', { n: total, min: testMinutes(total) })}</Text>
            <View style={styles.replay}>
              <Ionicons name="headset-outline" size={14} color={colors.faint} />
              <Text style={styles.small}>{t('tingleTest.headphones')}</Text>
            </View>
          </>
        ) : (
          <Text style={styles.small}>{t('tingleTest.empty')}</Text>
        )}
        <Button title={t('tingleTest.start')} icon="play" onPress={start} disabled={total === 0} style={{ marginTop: space.sm }} testID="tingle-start" />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md, paddingBottom: 48 },
  card: { ...plate, padding: space.lg, gap: space.sm },
  center: { alignItems: 'center' },
  title: { color: colors.text, fontSize: 28, fontFamily: fonts.display },
  lead: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'left' },
  small: { color: colors.faint, fontSize: 12, lineHeight: 17 },
  link: { color: colors.muted, fontSize: 12, textDecorationLine: 'underline' },
  mini: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.sm, marginBottom: space.xs },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  count: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  dots: { flex: 1, flexDirection: 'row', gap: 3 },
  dot: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.border },
  dotNow: { backgroundColor: colors.primary },
  name: { color: colors.text, fontSize: 28, fontFamily: fonts.display, marginTop: space.md },
  by: { color: colors.faint, fontSize: 12, maxWidth: '100%' },
  track: { alignSelf: 'stretch', marginHorizontal: space.xl, height: 5, borderRadius: 3, backgroundColor: colors.border, marginTop: space.md },
  bar: { height: 5, borderRadius: 3, backgroundColor: colors.primary },
  replay: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: space.xs },
  answers: { flexDirection: 'row', gap: 6, marginTop: space.lg },
  answer: { flex: 1 },
  type: { color: colors.text, fontSize: 30, fontFamily: fonts.display, marginTop: space.md, textAlign: 'center' },
  buttons: { alignSelf: 'stretch', gap: space.sm, marginTop: space.md },
  friend: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  friendTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
});
