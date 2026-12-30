import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioStatus } from 'expo-audio';
import { createListenMeter, isNewPlay, type ListenMeter } from '@/lib/listen';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { ApiError } from '@/api/client';
import { playlistApi } from '@/api/endpoints';
import { useAuth } from '@/store/auth';
import type { BenchArt } from '@/components/brand/Bench';
import { keepForNight, keptUriOf } from './downloads';
import { createKeeper } from './keeper';
import { setPlayerLoop, setPlayerVolume } from './playerControls';
import { isAtEnd, sleepTimerVolume, timerState } from './sleepTimer';

/** 지금 재생 중인 완성본 */
export type NowPlaying = {
  playlistId: number;
  title: string;
  subtitle: string;
  colors: string[];
  /** 미니 플레이어·플레이어에 그릴 나무판 (첫째 줄·둘째 줄) */
  art?: BenchArt;
  uri: string;
  duration: number;
  isLocal: boolean;
  /** 얼마나 들을까요? (분). 0보다 크면 한 바퀴를 반복하고 그 시간 뒤에 스르르 꺼짐, 0이면 한 번만 */
  listenMinutes?: number;
};

type PlayerContextValue = {
  nowPlaying: NowPlaying | null;
  /** 끊겨서 다시 잇는 중이면 듣던 자리에서 재생 중인 것으로 보임 */
  status: AudioStatus;
  /** 인터넷이 끊겨 다시 잇는 중 */
  lost: boolean;
  play: (track: NowPlaying) => void;
  toggle: () => void;
  pause: () => void;
  seekBy: (seconds: number) => void;
  seekTo: (seconds: number) => void;
  /** 그 자리부터 재생 (멈춰 있었어도) */
  playFrom: (seconds: number) => void;
  stop: () => void;
  loop: boolean;
  setLoop: (loop: boolean) => void;
  /** 수면 타이머 종료 시각 (ms, 없으면 null) */
  sleepEndsAt: number | null;
  /** 수면 타이머 남은 시간 (ms, 1초마다 갱신) */
  sleepRemainingMs: number | null;
  startSleepTimer: (minutes: number) => void;
  cancelSleepTimer: () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

const isNative = Platform.OS !== 'web';

/**
 * 앱 전체에서 하나만 쓰는 완성본 플레이어.
 * - 화면을 끄거나 다른 앱으로 가도 계속 재생 (shouldPlayInBackground)
 * - 잠금화면/알림창에 재생 컨트롤 표시 (setActiveForLockScreen)
 * - 수면 타이머: 끝나기 30초 전부터 서서히 작아지다가 멈춤
 * - 조합의 "얼마나 들을까요?"(listenMinutes)는 틀 때마다 여기서 적용. 타이머가 끝난 조합을 다음 날 다시 틀면(앱을 안 껐어도) 처음부터 다시
 */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);
  const [loop, setLoopState] = useState(false);
  // 수면 타이머: auto = 조합의 listenMinutes로 저절로 켠 것 (직접 고른 타이머는 다른 조합을 틀어도 그대로)
  const [sleep, setSleep] = useState<{ endsAt: number; auto: boolean } | null>(null);
  const [sleepRemainingMs, setSleepRemainingMs] = useState<number | null>(null);
  const sleepEndsAt = sleep?.endsAt ?? null;
  // 타이머가 다 돼서 멈췄는지 (다시 틀면 새로 시작) · 지금 재생을 시작한 시각 (멈춰 있으면 null)
  const timerDone = useRef(false);
  // 한 바퀴만 듣는 조합인데 직접 고른 타이머 때문에 반복하는 중인지 (타이머가 끝나거나 끄면 반복도 원래대로)
  const timerLoops = useRef(false);
  const playStartedAt = useRef<number | null>(null);
  // 마지막에 튼 조합과 멈춘 시각 → 재생 기록을 다시 보낼지
  const lastPlay = useRef<{ playlistId: number | null; pausedAt: number | null }>({ playlistId: null, pausedAt: null });

  // 끊기면 듣던 자리부터 다시 잇고, 밤새 반복하는 소리는 휴대폰에 받아 두고 틀기
  const [lostAt, setLostAt] = useState<number | null>(null);
  const [keeper] = useState(() => createKeeper({
    player,
    freshUrl: async (playlistId) => {
      try {
        const render = await playlistApi.render(playlistId);
        return render.status === 'DONE' ? render.fileUrl ?? null : null;
      } catch (e) {
        if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return null;
        throw e;
      }
    },
    keep: keepForNight,
    onLost: setLostAt,
  }));
  useEffect(() => {
    const status$ = player.addListener('playbackStatusUpdate', (s) => keeper.onStatus(s));
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') keeper.wake(); });
    return () => {
      status$.remove();
      app.remove();
    };
  }, [player, keeper]);

  const startTimer = useCallback((minutes: number, auto: boolean) => {
    timerDone.current = false;
    setPlayerVolume(player, 1);
    setSleep({ endsAt: Date.now() + minutes * 60_000, auto });
    setSleepRemainingMs(minutes * 60_000);
  }, [player]);
  const clearTimer = useCallback(() => {
    timerDone.current = false;
    setPlayerVolume(player, 1);
    setSleep(null);
    setSleepRemainingMs(null);
  }, [player]);

  // 오래 들음: 같은 조합을 10분·30분·1시간…넘게 재생할 때마다 알림 (관리자 통계 "잠들 때까지 들었는지" · 잠 기록 "얼마나 들었는지")
  const meter = useRef<{ playlistId: number | null; meter: ListenMeter }>({ playlistId: null, meter: createListenMeter() });
  const playingId = status.playing ? nowPlaying?.playlistId ?? null : null;
  useEffect(() => {
    const now = Date.now();
    const m = meter.current;
    if (playingId !== null && m.playlistId !== playingId) {
      m.meter.pause(now);
      meter.current = { playlistId: playingId, meter: createListenMeter() };
    }
    const check = () => {
      const cur = meter.current;
      const passed = cur.playlistId !== null ? cur.meter.check(Date.now()) : 0;
      if (cur.playlistId !== null && passed && useAuth.getState().status === 'signedIn') {
        playlistApi.listened(cur.playlistId, passed).catch(() => undefined);
      }
    };
    if (playingId === null) {
      playStartedAt.current = null;
      lastPlay.current.pausedAt = now;
      meter.current.meter.pause(now);
      check();
      return undefined;
    }
    playStartedAt.current = now;
    // 재생 기록: 처음 틀 때 + 30분 넘게 멈췄다 다시 틀 때 (앱을 안 끄고 다음 날 밤에 또 들어도 잠 기록에 남게)
    const last = lastPlay.current;
    if ((last.playlistId !== playingId || isNewPlay(last.pausedAt, now)) && useAuth.getState().status === 'signedIn') {
      playlistApi.recordPlay(playingId).catch(() => undefined);
    }
    lastPlay.current = { playlistId: playingId, pausedAt: now };
    meter.current.meter.play(now);
    const timer = setInterval(check, 15_000);
    return () => {
      clearInterval(timer);
      check();
    };
  }, [playingId]);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true, // 무음 모드에서도 재생
      shouldPlayInBackground: true, // 화면 꺼져도 재생
      interruptionMode: 'doNotMix', // 잠금화면 컨트롤에 필요
    }).catch(() => undefined);
  }, []);

  /** 처음으로 옮겨야 하면 옮긴 뒤 재생 (한 번만 듣는 조합을 끝까지 들은 뒤) */
  const resume = useCallback(() => {
    if (keeper.resume()) return;
    if (isAtEnd(player.currentTime, player.duration)) {
      void player.seekTo(0).then(() => player.play()).catch(() => player.play());
      return;
    }
    player.play();
  }, [player, keeper]);

  const play = useCallback(
    (track: NowPlaying) => {
      const minutes = track.listenMinutes ?? 0;
      // 직접 고른 타이머가 가는 중이면 다른 조합을 틀어도 그대로 (웹과 같음), 아니면 조합에 정해 둔 시간대로
      const chosenLeft = sleep && !sleep.auto ? (sleep.endsAt - Date.now()) / 1000 : 0;
      const repeat = minutes > 0 || chosenLeft > 0;
      setPlayerLoop(player, repeat);
      setLoopState(repeat);
      timerLoops.current = chosenLeft > 0 && minutes <= 0;
      if (chosenLeft <= 0) {
        if (minutes > 0) startTimer(minutes, true);
        else clearTimer();
      }
      const seconds = chosenLeft > 0 ? chosenLeft : minutes * 60;
      if (nowPlaying?.uri !== track.uri) {
        player.replace(keptUriOf(track.uri) ?? track.uri);
        keeper.load({ playlistId: track.playlistId, uri: keptUriOf(track.uri) ?? track.uri, repeat: repeat && seconds > track.duration });
        keeper.resume();
        player.play();
      } else {
        resume();
      }
      setNowPlaying(track);
      if (isNative) {
        try {
          player.setActiveForLockScreen(
            true,
            { title: track.title, artist: track.subtitle, albumTitle: 'ASMR Block' },
            { showSeekBackward: true, showSeekForward: true },
          );
        } catch {
          // 잠금화면 컨트롤을 지원하지 않는 환경
        }
      }
    },
    [player, keeper, nowPlaying?.uri, sleep, startTimer, clearTimer, resume],
  );

  const pause = useCallback(() => {
    keeper.pause();
    player.pause();
  }, [player, keeper]);
  const lost = lostAt !== null;
  const toggle = useCallback(() => (player.playing || lost ? pause() : resume()), [player, lost, pause, resume]);
  const seekTo = useCallback((seconds: number) => {
    if (!keeper.move(seconds)) void player.seekTo(Math.max(0, seconds));
  }, [player, keeper]);
  // toggle을 쓰면 막 틀기 시작한 순간(상태가 아직 안 왔을 때)에 눌렀을 때 도로 멈추고, 끝까지 들은 뒤엔 맨 처음으로 가 버림
  const playFrom = useCallback((seconds: number) => {
    const waiting = keeper.move(seconds);
    if (keeper.resume() || waiting) return;
    void player.seekTo(Math.max(0, seconds));
    player.play();
  }, [player, keeper]);
  const seekBy = useCallback(
    (seconds: number) => {
      if (!keeper.move(seconds, true)) void player.seekTo(Math.max(0, Math.min(player.duration || Infinity, player.currentTime + seconds)));
    },
    [player, keeper],
  );

  const stop = useCallback(() => {
    keeper.unload();
    player.pause();
    if (isNative) {
      try {
        player.clearLockScreenControls();
      } catch {
        // 무시
      }
    }
    setNowPlaying(null);
    clearTimer();
  }, [player, keeper, clearTimer]);

  // 다른 사람이 로그인하면 앞사람이 듣던 것은 내림 (로그인이 풀린 것만으로는 안 멈춤: 자면서 듣는 중일 수 있음)
  useEffect(() => {
    let last = useAuth.getState().user?.id;
    return useAuth.subscribe(({ user }) => {
      if (user && last !== undefined && user.id !== last) stop();
      last = user?.id ?? last;
    });
  }, [stop]);

  const setLoop = useCallback(
    (value: boolean) => {
      timerLoops.current = false;
      setPlayerLoop(player, value);
      keeper.setRepeat(value);
      setLoopState(value);
    },
    [player, keeper],
  );

  // 직접 고르면 그 시간 동안 반복 (한 바퀴만 듣는 조합이 1시간을 골랐는데 17분 만에 끝나지 않게)
  const startSleepTimer = useCallback((minutes: number) => {
    const loops = timerLoops.current || !loop;
    startTimer(minutes, false);
    setLoop(true);
    timerLoops.current = loops;
  }, [startTimer, setLoop, loop]);
  const cancelSleepTimer = useCallback(() => {
    clearTimer();
    if (timerLoops.current) setLoop(false);
  }, [clearTimer, setLoop]);

  // 수면 타이머: 1초마다 남은 시간에 맞춰 볼륨 조절, 끝나면 정지
  const listenMinutes = nowPlaying?.listenMinutes ?? 0;
  useEffect(() => {
    if (sleepEndsAt === null) return undefined;
    const timer = setInterval(() => {
      const now = Date.now();
      const state = timerState(sleepEndsAt, now, playStartedAt.current);
      if (state === 'run') {
        setSleepRemainingMs(sleepEndsAt - now);
        setPlayerVolume(player, sleepTimerVolume(sleepEndsAt - now));
        return;
      }
      if (state === 'stale') {
        // 어젯밤에 멈춰 둔 타이머인데 오늘 다시 틀었음 → 그 시간만큼 새로
        if (listenMinutes > 0) startTimer(listenMinutes, true);
        else cancelSleepTimer();
        return;
      }
      pause();
      cancelSleepTimer();
      timerDone.current = true;
    }, 1000);
    return () => clearInterval(timer);
  }, [sleepEndsAt, player, pause, listenMinutes, startTimer, cancelSleepTimer]);

  // 타이머가 다 돼서 멈춘 조합을 다시 틀면 (화면·미니 플레이어·잠금화면 어디서든) 타이머도 다시
  const playing = playingId !== null;
  useEffect(() => {
    if (!playing || !timerDone.current || listenMinutes <= 0) return undefined;
    const timer = setTimeout(() => startTimer(listenMinutes, true), 0);
    return () => clearTimeout(timer);
  }, [playing, listenMinutes, startTimer]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      nowPlaying, status: lostAt === null ? status : { ...status, playing: true, currentTime: lostAt, duration: status.duration || (nowPlaying?.duration ?? 0) }, lost, play, toggle, pause, seekBy, seekTo, playFrom, stop,
      loop, setLoop, sleepEndsAt, sleepRemainingMs, startSleepTimer, cancelSleepTimer,
    }),
    [nowPlaying, status, lostAt, lost, play, toggle, pause, seekBy, seekTo, playFrom, stop, loop, setLoop, sleepEndsAt, sleepRemainingMs, startSleepTimer, cancelSleepTimer],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextValue {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer는 PlayerProvider 안에서만 쓸 수 있어요.'); // i18n-ok (개발자용)
  return context;
}
