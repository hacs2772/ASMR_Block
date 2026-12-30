import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { BlockLoader } from '@/components/BlockLoader';
import { BlockVideoPanel } from '@/components/BlockVideoPanel';
import { artOf } from '@/components/brand/Bench';
import { CollectButton } from '@/components/CollectButton';
import { useComboLine } from '@/components/ComboCard';
import { headerEnd } from '@/components/HeaderActions';
import { playingArt } from '@/components/MiniPlayer';
import { PlayerBench } from '@/components/player/PlayerBench';
import { SeekLine } from '@/components/player/SeekLine';
import { ReportSheet } from '@/components/ReportSheet';
import { TingleMarkButton } from '@/components/TingleMarkButton';
import { playlistApi } from '@/api/endpoints';
import type { PlaylistDetail, Render, Track } from '@/api/types';
import { canDownload, listSaved, localUriOf, localUriOfSaved, removeTrack, saveTrack, type SavedTrack } from '@/audio/downloads';
import { usePlayer, type NowPlaying } from '@/audio/PlayerProvider';
import { sleepOptionLabel, SLEEP_OPTIONS_MIN } from '@/audio/sleepTimer';
import { isLoadedTrack } from '@/audio/track';
import { Button, Chip, ChipRow, EmptyState, IconButton, LightBar, LitDot, PlayButton, SettingRow, TextButton, Toggle, type IconName } from '@/components/ui';
import { confirm, notify } from '@/lib/dialog';
import { shareLinks } from '@/lib/share';
import { formatDuration, formatMinutes } from '@/lib/format';
import { useAuth } from '@/store/auth';
import { categoryFallbackColor, colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';

const isWorking = (r?: Render) => r?.status === 'PENDING' || r?.status === 'PROCESSING';
/** 트랙 블록 색 (예전 판에서 저장한 것과 모양을 맞춤, 그림은 art) */
const colorsOf = (track: Track | null) => (track?.items ?? []).map((i) => i.category?.color ?? categoryFallbackColor);
/** 어떤 소리가 들었는지 한 줄 (같은 블록은 한 번만, 셋까지) */
const namesOf = (p: PlaylistDetail) => [...new Set([...(p.main?.items ?? []), ...(p.mix?.items ?? [])].map((i) => i.title))];

/**
 * 듣는 화면: 위는 밤 협탁(내 블록이 끼워진 나무판, 지금 들리는 블록에만 불), 아래는 이름·재생 줄·큰 재생 버튼.
 * 완성본 만들기 → 재생, 잠들기 타이머, 휴대폰에 저장
 */
export default function PlayerScreen() {
  const { t } = useTranslation();
  // notice = 만들고 바로 온 경우 어떻게 쌓았는지 한 줄 (오늘 밤 조합)
  const { id, offline, autoplay, notice } = useLocalSearchParams<{ id: string; offline?: string; autoplay?: string; notice?: string }>();
  const playlistId = Number(id);
  const queryClient = useQueryClient();
  const { status: authStatus, user } = useAuth();
  const player = usePlayer();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const line = useComboLine();
  const [timerOpen, setTimerOpen] = useState(false);
  const [saved, setSaved] = useState<SavedTrack | null>(null);
  // 영상도 같이 보기: 기본은 꺼짐(소리만). 화면이 꺼지거나 앱을 벗어나면, 잠들기 타이머가 끝나 가면 저절로 꺼짐
  const [showVideo, setShowVideo] = useState(false);
  const [reporting, setReporting] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state !== 'active') setShowVideo(false); });
    return () => sub.remove();
  }, []);
  const sleepEnding = player.sleepRemainingMs !== null && player.sleepRemainingMs < 20_000;
  const videoOn = showVideo && !sleepEnding;

  const detail = useQuery({ queryKey: ['playlist', playlistId], queryFn: () => playlistApi.get(playlistId), enabled: offline !== '1' });
  const render = useQuery({
    queryKey: ['render', playlistId],
    queryFn: () => playlistApi.render(playlistId),
    enabled: detail.isSuccess,
    initialData: detail.data?.render,
    refetchInterval: (q) => (isWorking(q.state.data) ? 1500 : false),
    refetchIntervalInBackground: true, // 만드는 사이 화면을 꺼도 다 되면 재생
  });

  useEffect(() => {
    listSaved().then((tracks) => setSaved(tracks.find((track) => track.playlistId === playlistId) ?? null));
  }, [playlistId]);

  const request = useMutation({
    mutationFn: () => playlistApi.requestRender(playlistId),
    onSuccess: (r) => queryClient.setQueryData(['render', playlistId], r),
    onError: (e) => notify(t('player.renderFailed'), (e as Error).message),
  });

  const p: PlaylistDetail | undefined = detail.data;
  const r = render.data;
  // 고쳐서 저장한 조합이면 플레이어에 올라간 것은 옛 소리 → 새로 틀어야 함
  const isCurrent = isLoadedTrack(player.nowPlaying, playlistId, r?.fileUrl ?? null, p?.listenMinutes ?? null);

  // "얼마나 들을까요?" 시간이 정해져 있으면 한 바퀴를 반복하고, 그 시간 뒤에 서서히 작아지며 꺼짐 (PlayerProvider가 틀 때 적용)
  const listenMinutes = p?.listenMinutes ?? saved?.listenMinutes ?? 0;
  const trackFor = (fileUrl: string, duration: number): NowPlaying => {
    const local = localUriOf(fileUrl);
    return {
      playlistId,
      title: p?.title ?? saved?.title ?? '',
      subtitle: p ? `${p.owner.nickname} · ASMR Block` : saved?.subtitle ?? 'ASMR Block',
      colors: p ? colorsOf(p.main) : saved?.colors ?? [],
      art: p ? artOf(p) : saved?.art,
      uri: local ?? fileUrl,
      duration,
      isLocal: local !== null,
      listenMinutes,
    };
  };

  const playOrToggle = () => {
    if (isCurrent) return player.toggle();
    if (r?.status === 'DONE' && r.fileUrl) {
      player.play(trackFor(r.fileUrl, r.duration ?? 0));
    } else if (saved) {
      player.play({ ...saved, uri: localUriOfSaved(saved), isLocal: true, listenMinutes });
    }
  };

  // 편집기에서 저장하고 왔거나 "바로 듣기"로 왔으면: 완성본이 다 되는 대로 자동 재생 (한 번만, 이미 나오고 있으면 그대로)
  const autoplayed = useRef(false);
  const playLatest = useRef(playOrToggle);
  useEffect(() => { playLatest.current = () => { if (!isCurrent || !player.status.playing) playOrToggle(); }; });
  const ready = r?.status === 'DONE' && !!r.fileUrl;
  useEffect(() => {
    if (autoplay !== '1' || !ready || autoplayed.current) return;
    autoplayed.current = true;
    playLatest.current();
  }, [autoplay, ready]);

  // 완성본이 아직 없으면 로그인한 사람은 바로 만들기 시작 (바로 듣기로 왔으면 다 되는 대로 위에서 자동 재생)
  const autoRequested = useRef(false);
  const requestLatest = useRef(request.mutate);
  useEffect(() => { requestLatest.current = request.mutate; });
  useEffect(() => {
    if (autoRequested.current || authStatus !== 'signedIn' || saved) return;
    if (r?.status !== 'NOT_REQUESTED') return;
    autoRequested.current = true;
    requestLatest.current();
  }, [authStatus, r?.status, saved]);

  const download = useMutation({
    mutationFn: async () => {
      if (!p || !r?.fileUrl) throw new Error(t('player.noRender'));
      await saveTrack(r.fileUrl, {
        playlistId, title: p.title, subtitle: `${p.owner.nickname} · ASMR Block`,
        colors: colorsOf(p.main), art: artOf(p), duration: r.duration ?? p.totalDuration, listenMinutes: p.listenMinutes, userId: user?.id,
      });
      setSaved((await listSaved()).find((track) => track.playlistId === playlistId) ?? null);
    },
    onError: (e) => notify(t('player.saveFailed'), (e as Error).message),
  });

  const removeSaved = async () => {
    await removeTrack(playlistId);
    setSaved(null);
  };

  /** 나무판의 블록을 누르거나 재생 줄을 끌면 그 시간으로 (멈춰 있었으면 거기서부터 재생) */
  const seekTo = (seconds: number) => {
    if (isCurrent) return player.playFrom(seconds);
    playOrToggle();
    setTimeout(() => player.seekTo(seconds), 400);
  };

  // ---------- 화면 ----------
  const beta = useBetaOpen();
  if (offline !== '1' && detail.isLoading) return <BlockLoader style={{ marginTop: 160 }} />;
  if (offline !== '1' && detail.isError && !saved) {
    return (
      <EmptyState title={t('player.loadFailed')} message={(detail.error as Error).message} style={{ paddingTop: insets.top + 90 }}>
        <TextButton title={t('player.toCombos')} onPress={() => { router.dismissTo('/combos'); }} role="link" />
      </EmptyState>
    );
  }

  const title = p?.title ?? saved?.title ?? '';
  const canPlay = (r?.status === 'DONE' && !!r.fileUrl) || !!saved;
  const videoCount = [...(p?.main?.items ?? []), ...(p?.mix?.items ?? [])].filter((i) => i.design?.hasVideo).length;
  const status = player.status;
  const position = isCurrent ? status.currentTime : 0;
  const duration = isCurrent && status.duration > 0 ? status.duration : r?.duration ?? saved?.duration ?? p?.totalDuration ?? 0;
  const playing = isCurrent && status.playing;
  const working = isWorking(r) || request.isPending;
  const mine = !!user && p?.owner.id === user.id;
  const names = p ? namesOf(p) : [];
  const left = isCurrent ? player.sleepRemainingMs : null;
  const watching = videoOn && !!p && isCurrent;
  // 위쪽 절반이 밤 협탁. 영상을 켜면 영상 자리를 내주고 낮게
  const benchHeight = watching ? 230 : Math.round(Math.min(480, Math.max(320, height * 0.47)));

  /**
   * 공유하기: https://asmrblock.com/s/{id} → 카톡에 붙이면 조합 이름·블록 그림 미리보기 카드, 누르면 바로 듣기.
   * 담아 온 복사본이면 원래 조합을, 내 비공개 조합이면 공개로 바꿀지 먼저 물어봄
   */
  const share = async () => {
    if (!p) return;
    const shareId = p.collect.sourcePlaylistId ?? p.id;
    if (shareId === p.id && !p.isPublic) {
      if (!user || p.owner.id !== user.id) return;
      const ok = await confirm(t('player.privateTitle'), t('player.privateBody'), t('player.makePublic'));
      if (!ok) return;
      try {
        const updated = await playlistApi.setPublic(p.id, true);
        queryClient.setQueryData(['playlist', playlistId], updated);
        void queryClient.invalidateQueries({ queryKey: ['playlists'] });
      } catch (e) {
        notify(t('player.publicFailed'), (e as Error).message);
        return;
      }
    }
    const url = shareLinks.combo(shareId);
    const message = `${t('player.shareMessage', { title: p.title })}\n${url}`;
    try {
      await Share.share(Platform.OS === 'ios' ? { message: t('player.shareMessage', { title: p.title }), url } : { message, title: p.title });
    } catch {
      // 웹 미리보기 등 공유 창이 없으면 링크 복사
      try {
        await globalThis.navigator?.clipboard?.writeText(url);
        notify(t('share.copied'), t('share.copiedBody'));
      } catch {
        notify(t('share.sendThis'), url);
      }
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} contentInsetAdjustmentBehavior="never">
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={[styles.headerActions, headerEnd]}>
              {p && <IconButton icon="share-social-outline" label={t('player.share')} onPress={() => void share()} testID="share-combo" />}
              {p && !mine && <IconButton icon="flag-outline" label={t('player.report')} onPress={() => setReporting(true)} testID="report-combo" />}
              {p && mine && (
                <IconButton icon="create-outline" label={t('player.edit')} onPress={() => router.push({ pathname: '/editor/[id]', params: { id: String(playlistId) } })} />
              )}
            </View>
          ),
        }}
      />

      {watching && <View style={{ paddingTop: insets.top + 56, paddingHorizontal: space.page }}><BlockVideoPanel playlist={p} position={position} playing={status.playing} /></View>}
      <PlayerBench combo={p ?? (saved ? playingArt(saved) : null)} width={width} height={benchHeight} position={position} duration={duration} playing={playing} ready={canPlay}
        progress={!canPlay && working ? r?.progress ?? 0 : null} onSeek={seekTo} />

      <View style={styles.inset}>
        {!!notice && <Text style={styles.notice} testID="player-notice">{notice}</Text>}
        <Text style={styles.title} accessibilityRole="header" testID="player-title">{title}</Text>
        {names.length > 0 && (
          <Text style={styles.names} numberOfLines={2}>
            {names.slice(0, 3).join(', ')}{names.length > 3 ? ` ${t('player.moreBlocks', { count: names.length - 3 })}` : ''}
          </Text>
        )}
        <Text style={styles.meta}>{p ? [line(p), mine ? null : `@${p.owner.nickname}`].filter(Boolean).join(', ') : t('player.savedOnPhone')}</Text>
        {p?.collect.sourceOwner && <Text style={styles.meta}>{t('player.collectedFrom', { nickname: p.collect.sourceOwner.nickname })}</Text>}
        {p && user && !mine && (
          <View style={styles.collect}>
            <CollectButton playlist={p} compact />
            {p.collect.collectCount > 0 && <Text style={styles.collectors}>{t('player.collectors', { count: p.collect.collectCount })}</Text>}
          </View>
        )}

        {canPlay ? (
          <>
            <View style={{ marginTop: 14 }}><SeekLine value={position} max={duration} onSeek={seekTo} label={t('player.position')} /></View>
            <View style={styles.times}>
              <Text style={styles.time}>{formatDuration(position)}</Text>
              <Text style={styles.time}>{isCurrent && player.lost ? t('player.lost') : left !== null ? t('player.fadesIn', { time: formatMinutes(left / 1000) }) : formatDuration(duration)}</Text>
            </View>

            <View style={styles.controls}>
              <SideButton icon="moon-outline" label={t('player.sleepTitle')} on={player.sleepEndsAt !== null} onPress={() => setTimerOpen(!timerOpen)} testID="player-timer" />
              <SkipButton seconds={-15} label={t('player.back15')} onPress={() => isCurrent && player.seekBy(-15)} />
              <PlayButton playing={playing} onPress={playOrToggle} label={playing ? t('common.pause') : t('common.play')} size={84} testID="player-play" />
              <SkipButton seconds={15} label={t('player.fwd15')} onPress={() => isCurrent && player.seekBy(15)} />
              <SideButton icon="repeat-outline" label={player.loop ? t('player.loopOn') : t('player.loop')} on={player.loop} onPress={() => player.setLoop(!player.loop)} testID="player-loop" />
            </View>
          </>
        ) : (
          <View style={styles.wait}>
            {working ? (
              <>
                <LightBar ratio={(r?.progress ?? 0) / 100} />
                <Text style={styles.waitText} testID="render-progress">{t('player.rendering', { p: r?.progress ?? 0 })}</Text>
                <Text style={styles.waitHint}>{(p?.totalDuration ?? 0) > 3600 ? t('player.renderLong') : t('player.renderShort')}</Text>
              </>
            ) : authStatus !== 'signedIn' ? (
              <>
                <Text style={styles.waitText}>{t('player.loginToListen')}</Text>
                <BetaLoginButton style={{ marginTop: 18 }} />
                <Button title={t('player.login')} variant={beta ? 'secondary' : 'primary'} onPress={() => router.push('/login')} style={{ marginTop: 14 }} />
              </>
            ) : r?.status === 'LOCKED' ? (
              // 아직 안 산 유료 블록이 든 남의 조합: 완성본은 담은(산) 뒤에만 (위 "조합 담기")
              <Text style={styles.waitText} testID="render-locked">{t('player.locked', { n: p?.collect.lockedCount ?? 1 })}</Text>
            ) : r?.status === 'FAILED' ? (
              <>
                <Text style={styles.waitText}>{t('player.renderFailedRetry')}</Text>
                <Button title={t('player.retry')} onPress={() => request.mutate()} style={{ marginTop: 18 }} testID="make-render" />
              </>
            ) : <BlockLoader size="small" />}
          </View>
        )}
      </View>

      {canPlay && timerOpen && (
        <View style={styles.timer} testID="player-timer-options">
          <ChipRow>
            {player.sleepEndsAt !== null && <Chip label={t('player.off')} onPress={player.cancelSleepTimer} testID="player-timer-off" />}
            {SLEEP_OPTIONS_MIN.map((m) => <Chip key={m} label={sleepOptionLabel(m)} onPress={() => player.startSleepTimer(m)} testID={`player-timer-${m}`} />)}
          </ChipRow>
          <Text style={[styles.waitHint, styles.inset]}>{t('player.sleepHint')}</Text>
        </View>
      )}

      {canPlay && (
        <View style={styles.inset}>
          {p && isCurrent ? <View style={{ marginTop: 26 }}><TingleMarkButton playlist={p} seconds={position} /></View> : null}
          {(videoCount > 0 || canDownload) && <View style={styles.rows}>
            {videoCount > 0 && (
              <SettingRow title={t('player.videoToo')} hint={t('player.videoBlocks', { count: videoCount })}>
                <Toggle value={videoOn} onChange={setShowVideo} disabled={!isCurrent || sleepEnding} label={t('player.videoToo')} testID="video-toggle" />
              </SettingRow>
            )}
            {canDownload && (
              <SettingRow title={t('player.saveToPhone')} hint={saved ? t('player.savedHint') : t('player.saveHint')}>
                {saved ? <TextButton title={t('player.savedDelete')} color={colors.muted} onPress={() => void removeSaved()} />
                  : <TextButton title={download.isPending ? t('player.saving') : t('player.saveNow')} loading={download.isPending} onPress={() => download.mutate()} />}
              </SettingRow>
            )}
          </View>}
        </View>
      )}
      {p && (
        <ReportSheet visible={reporting} onClose={() => setReporting(false)} target={{ type: 'PLAYLIST', id: p.id, title: p.title }}
          owner={p.owner} />
      )}
    </ScrollView>
  );
}

/** 재생 버튼 양옆의 작은 버튼: 켜져 있으면 아래에 불빛 점 */
function SideButton({ icon, label, on, onPress, testID }: { icon: IconName; label: string; on: boolean; onPress: () => void; testID?: string }) {
  return (
    <View style={styles.side}>
      <IconButton icon={icon} label={label} size={25} color={on ? colors.primary : colors.muted} onPress={onPress} testID={testID} />
      {on && <LitDot size={5} style={styles.sideDot} />}
    </View>
  );
}

/** 15초 앞뒤로: 둥근 화살표 안에 15 */
function SkipButton({ seconds, label, onPress }: { seconds: number; label: string; onPress: () => void }) {
  const back = seconds < 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.side, pressed && { opacity: 0.6 }]}>
      <Svg width={34} height={34} viewBox="0 0 34 34">
        <Path d={back ? 'M9.4 8.2A12 12 0 1 0 17 5.5' : 'M24.6 8.2A12 12 0 1 1 17 5.5'} stroke={colors.text} strokeWidth={1.7} strokeLinecap="round" fill="none" />
        <Path d={back ? 'M13 2.4 9 8.4l6.6 1.9' : 'M21 2.4l4 6-6.6 1.9'} stroke={colors.text} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <SvgText x={17} y={21.6} fontSize={10.5} fontWeight="500" fill={colors.text} textAnchor="middle">{Math.abs(seconds)}</SvgText>
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  inset: { paddingHorizontal: space.page },
  notice: { color: colors.primaryText, fontSize: 15, lineHeight: 22, marginTop: 14 },
  title: { ...display(32, 1.3), marginTop: 12 },
  names: { color: colors.muted, fontSize: 16, lineHeight: 24, marginTop: 4 },
  meta: { color: colors.faint, fontSize: 15, lineHeight: 22, marginTop: 2 },
  collect: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  collectors: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -2 },
  time: { color: colors.muted, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 },
  side: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  sideDot: { position: 'absolute', bottom: 2 },
  wait: { marginTop: 24 },
  waitText: { color: colors.text, fontSize: 16, lineHeight: 25, marginTop: 14 },
  waitHint: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 6 },
  timer: { marginTop: 22 },
  rows: { marginTop: 26, borderBottomWidth: 1, borderBottomColor: colors.border },
});
