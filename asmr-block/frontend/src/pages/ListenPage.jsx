import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { IoPause, IoPlay } from 'react-icons/io5';
import { Trans, useTranslation } from 'react-i18next';
import { errorMessage, playlistApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import useLangChange from '../locales/useLangChange';
import BetaLoginButton from '../components/common/BetaLoginButton';
import BlockVideoPanel from '../components/playlist/BlockVideoPanel';
import { CollectComboButton } from '../components/playlist/ComboCard';
import ListenBench from '../components/playlist/ListenBench';
import ShareButton from '../components/playlist/ShareButton';
import TingleMarkButton from '../components/playlist/TingleMarkButton';
import { useNoFabOver } from '../components/common/Feedback';
import { ReportButton } from '../components/common/Report';
import { formatDuration, formatLength, listenLabel } from '../lib/blocks';
import { createListenMeter, isNewPlay } from '../lib/listen';
import { positionState, sleepStep } from '../lib/sleep';
import useAuthStore from '../store/authStore';

const isWorking = (r) => r?.status === 'PENDING' || r?.status === 'PROCESSING';

/**
 * 조합 듣기: 완성본(서버가 두 줄을 끊김 없이 합친 파일)을 재생.
 * "얼마나 들을까요?"가 정해져 있으면 한 바퀴를 그 시간 동안 반복하고, 끝에 스르르 작아지며 꺼짐
 */
function ListenPage() {
  // 조합이 바뀌면(담은 복사본으로 넘어갈 때 등) 타이머·재생 기록까지 새로 시작
  const { id } = useParams();
  return <Listen key={id} id={id} />;
}

function Listen({ id }) {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuthStore();
  const [combo, setCombo] = useState(null);
  const [error, setError] = useState(null);
  const [render, setRender] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState({ current: 0, duration: 0 });
  const [endsAt, setEndsAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  // 떠 있는 의견 버튼이 재생·담기 버튼을 가리지 않게 (바닥글에도 의견 보내기가 있음)
  const noFab = useNoFabOver('listen', !!combo);
  const pausedAt = useRef(null); // 마지막으로 멈춘 시각 (아직 안 틀었으면 null)
  // 오래 들음: 10분·30분·1시간…을 넘을 때마다 알림 (관리자 통계 "잠들 때까지 들었는지" · 잠 기록 "얼마나 들었는지")
  const meter = useRef(createListenMeter());
  const checkListened = useCallback(() => {
    const passed = meter.current.check(Date.now());
    if (passed && useAuthStore.getState().isAuthenticated) {
      playlistApi.listened(id, passed).catch(() => {});
    }
  }, [id]);
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(checkListened, 15000);
    return () => clearInterval(timer);
  }, [playing, checkListened]);
  // 영상도 같이 보기: 기본은 꺼짐(소리만). 화면을 벗어나거나 잠들기 타이머가 끝나 가면 저절로 꺼짐
  const [showVideo, setShowVideo] = useState(false);
  useEffect(() => {
    const onHide = () => { if (document.hidden) setShowVideo(false); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  useEffect(() => {
    setCombo(null);
    playlistApi.get(id).then((c) => { setCombo(c); setRender(c.render); }).catch((e) => setError(errorMessage(e)));
  }, [id]);
  // 언어를 바꾸면 조합·블록 이름만 새 언어로 (듣던 소리는 그대로)
  useLangChange(() => { playlistApi.get(id).then(setCombo).catch(() => {}); });

  const request = useCallback(async () => {
    setRequesting(true);
    try { setRender(await playlistApi.requestRender(id)); } catch (e) { setRender({ status: 'FAILED' }); } finally { setRequesting(false); }
  }, [id]);

  // 완성본이 아직 없으면 로그인한 사람은 바로 만들기 시작
  useEffect(() => {
    if (isAuthenticated && render?.status === 'NOT_REQUESTED') request();
  }, [isAuthenticated, render?.status, request]);

  // 만드는 중이면 1.5초마다 확인
  useEffect(() => {
    if (!isWorking(render)) return undefined;
    const timer = setInterval(() => playlistApi.render(id).then(setRender).catch(() => {}), 1500);
    return () => clearInterval(timer);
  }, [id, render]);

  // 수면 타이머: 끝나는 시각(endsAt)과 시계로만 판단 → 화면이 꺼져 타이머가 늦어져도
  // 재생 중 오는 timeupdate, 0.5초 타이머, 화면으로 돌아왔을 때 중 어디서든 늦지 않게 멈춤 (마지막 20초는 점점 작게)
  const endsAtRef = useRef(null);
  endsAtRef.current = endsAt;
  const applySleep = useCallback(() => {
    const a = audioRef.current;
    const step = sleepStep(endsAtRef.current, Date.now());
    if (!a || step.left === null) return;
    if (step.stop) {
      a.pause();
      a.volume = 1;
      endsAtRef.current = null;
      setEndsAt(null);
      return;
    }
    if (a.volume !== step.volume) a.volume = step.volume;
    if (step.fading) setShowVideo(false);
  }, []);
  useEffect(() => {
    if (!endsAt || !playing) return undefined;
    const timer = setInterval(() => { setNow(Date.now()); applySleep(); }, 500);
    return () => clearInterval(timer);
  }, [endsAt, playing, applySleep]);
  useEffect(() => {
    const back = () => { if (!document.hidden) { setNow(Date.now()); applySleep(); checkListened(); } };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('pageshow', back);
    window.addEventListener('focus', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('pageshow', back);
      window.removeEventListener('focus', back);
    };
  }, [applySleep, checkListened]);

  /** 나무판을 누르거나 끌면 그 시간으로, 멈춰 있었으면 거기서부터 재생 */
  const seekTo = (seconds, play) => {
    const a = audioRef.current;
    if (!a || !a.duration) return;
    a.currentTime = Math.min(seconds, a.duration - 0.2);
    setTime({ current: a.currentTime, duration: a.duration });
    if (play && a.paused) toggle();
  };

  const start = () => {
    const a = audioRef.current;
    if (!a || !combo) return;
    a.volume = 1;
    a.loop = combo.listenMinutes > 0;
    // 타이머가 없거나, 멈춰 둔 사이 이미 지났으면(어젯밤에 멈추고 오늘 다시 틀 때) 새로 시작
    if (combo.listenMinutes > 0 && !(endsAtRef.current > Date.now())) {
      endsAtRef.current = Date.now() + combo.listenMinutes * 60 * 1000;
      setEndsAt(endsAtRef.current);
    }
    // 아이폰: 무음 스위치를 켜 둬도 소리가 나도록 "재생" 종류로 (지원하는 브라우저만)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 괜찮음 */ }
    a.play().catch(() => {});
    // 재생 기록: 처음 틀 때 + 30분 넘게 멈췄다 다시 틀 때 (화면을 켜 둔 채 다음 날 밤에 또 들어도 잠 기록에 남게)
    if (isAuthenticated && isNewPlay(pausedAt.current, Date.now())) playlistApi.recordPlay(id).catch(() => {});
    pausedAt.current = Date.now();
  };
  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (!a.paused) { a.pause(); return; }
    start();
  };
  const startRef = useRef(start);
  startRef.current = start;

  // 잠금화면·알림창 재생 조절 (Media Session): 조합 이름·그림 + 재생/멈춤/이동
  const ready = render?.status === 'DONE' && render.fileUrl;
  useEffect(() => {
    if (!combo || !ready || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return undefined;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new window.MediaMetadata({
        title: combo.title,
        artist: `@${combo.owner?.nickname ?? ''} · ASMR Block`,
        album: combo.listenMinutes > 0 ? t('common.repeat', { time: listenLabel(combo.listenMinutes) }) : t('listen.myTingle'),
        artwork: [
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        ],
      });
    } catch { /* MediaMetadata가 없는 브라우저 */ }
    const a = () => audioRef.current;
    const handlers = {
      play: () => startRef.current(),
      pause: () => a()?.pause(),
      stop: () => a()?.pause(),
      seekto: (d) => { if (a() && Number.isFinite(d.seekTime)) a().currentTime = d.seekTime; },
      seekbackward: (d) => { if (a()) a().currentTime = Math.max(0, a().currentTime - (d.seekOffset || 10)); },
      seekforward: (d) => { if (a()) a().currentTime = Math.min(a().duration || 0, a().currentTime + (d.seekOffset || 10)); },
    };
    Object.entries(handlers).forEach(([k, fn]) => { try { ms.setActionHandler(k, fn); } catch { /* 지원 안 함 */ } });
    return () => {
      Object.keys(handlers).forEach((k) => { try { ms.setActionHandler(k, null); } catch { /* 지원 안 함 */ } });
      try { ms.metadata = null; } catch { /* 괜찮음 */ }
    };
  }, [combo, ready]);
  const lastPosition = useRef(-1);
  const onTime = (e) => {
    const el = e.currentTarget;
    setTime({ current: el.currentTime, duration: el.duration });
    applySleep();
    const sec = Math.floor(el.currentTime);
    if (sec !== lastPosition.current && 'mediaSession' in navigator && navigator.mediaSession.setPositionState) {
      lastPosition.current = sec;
      const state = positionState(el.currentTime, el.duration);
      if (state) { try { navigator.mediaSession.setPositionState(state); } catch { /* 괜찮음 */ } }
    }
  };
  const setPlayback = (state) => {
    setPlaying(state === 'playing');
    if (state === 'playing') meter.current.play(Date.now());
    else { pausedAt.current = Date.now(); meter.current.pause(Date.now()); checkListened(); }
    try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = state; } catch { /* 괜찮음 */ }
  };

  if (error) {
    return (
      <div className="page pt-20 sm:pt-28">
        <h1 className="h-page">{error}</h1>
        <p className="mt-3 max-w-[30em] text-muted">{t('listen.goneHint')}</p>
        <Link to="/combos" className="btn-text mt-5"><span>{t('home.combosMore')}</span></Link>
      </div>
    );
  }
  if (!combo) return <BlockLoader className="pt-24" label={t('listen.loading')} />;

  const mine = user && combo.owner?.id === user.id;
  const videoCount = [...(combo.main?.items || []), ...(combo.mix?.items || [])].filter((i) => i.design?.hasVideo).length;
  const left = endsAt ? Math.max(0, Math.round((endsAt - now) / 1000)) : null;
  const working = isWorking(render) || requesting;
  const meta = [
    t('common.loop', { length: formatLength(combo.totalDuration) }),
    combo.listenMinutes > 0 ? t('common.repeatPlay', { time: listenLabel(combo.listenMinutes) }) : null,
  ].filter(Boolean).join(', ');

  return (
    <div>
      {showVideo && ready && <BlockVideoPanel combo={combo} currentTime={time.current} playing={playing} />}
      <ListenBench combo={combo} time={time.current} duration={time.duration} playing={playing} ready={!!ready}
        progress={working ? render?.progress ?? 0 : null} onSeek={seekTo} />

      <div ref={noFab} className="page mt-8">
        <div className="flex items-start gap-5 sm:gap-8">
          <div className="min-w-0 flex-1">
            <h1 className="h-page" data-testid="listen-title">{combo.title}</h1>
            <p className="mt-2 text-muted">
              {meta}
              {/* "@"와 닉네임이 두 줄로 갈라지지 않게 한 덩어리로 */}
              {combo.owner?.nickname && <>, <span className="whitespace-nowrap">@{combo.owner.nickname}</span></>}
            </p>
            {combo.collect?.sourceOwner && <p className="mt-1 text-[15px] text-faint">{t('listen.collectedFrom', { nickname: combo.collect.sourceOwner.nickname })}</p>}
          </div>
          {/* 재생 버튼은 제목 옆에: 휴대폰에서도 넘기지 않고 바로 보이게. 만드는 중에는 불 꺼진 채 자리만 */}
          {ready ? (
            <button type="button" onClick={toggle} className="play mt-1" aria-label={playing ? t('listen.pause') : t('listen.play')} data-testid="listen-play">
              {playing ? <IoPause size={28} /> : <IoPlay size={28} className="ml-1" />}
            </button>
          ) : working && <span className="play play-off mt-1" aria-hidden="true"><IoPlay size={28} className="ml-1" /></span>}
        </div>

        {ready ? (
          <>
            <input type="range" min={0} max={time.duration || 0} step={1} value={time.current} className="seek mt-6"
              style={{ '--p': `${time.duration ? (time.current / time.duration) * 100 : 0}%` }}
              onChange={(e) => seekTo(Number(e.target.value), false)} aria-label={t('listen.position')} aria-valuetext={formatDuration(time.current)} />
            <div className="flex justify-between text-[14px] tabular-nums text-muted">
              <span>{formatDuration(time.current)}</span>
              <span>{left !== null ? t('listen.fadesIn', { time: formatLength(left) }) : formatDuration(time.duration)}</span>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
              <TingleMarkButton combo={combo} seconds={time.current} />
              {videoCount > 0 && (
                <button type="button" onClick={() => setShowVideo((v) => !v)} aria-pressed={showVideo} data-testid="video-toggle"
                  className="flex min-h-[44px] items-center gap-3 text-[15px] text-ink">
                  <span className={`switch ${showVideo ? 'switch-on' : ''}`} />
                  <span>{t('listen.videoToggle')} <span className="text-faint">{t('listen.videoCount', { count: videoCount })}</span></span>
                </button>
              )}
            </div>
            <p className="mt-3 text-[14px] text-faint">{t('tingleMark.hint')}</p>
            <audio ref={audioRef} src={render.fileUrl} preload="metadata"
              onPlay={() => setPlayback('playing')} onPause={() => setPlayback('paused')}
              onLoadedMetadata={(e) => setTime({ current: 0, duration: e.currentTarget.duration })}
              onTimeUpdate={onTime} data-testid="listen-audio" />
          </>
        ) : working ? (
          <div className="mt-7 max-w-md">
            <div className="bar"><div className="transition-all" style={{ width: `${render?.progress ?? 0}%` }} /></div>
            <p className="mt-4 text-muted" role="status">{t('listen.building', { progress: render?.progress ?? 0 })}</p>
          </div>
        ) : !isAuthenticated ? (
          <div className="mt-7 max-w-md">
            <p className="text-ink">{t('listen.loginToListen')}</p>
            {/* 베타: 링크로 처음 온 사람도 가입 없이 바로 듣게 (누르면 이 화면 그대로 완성본 만들기 시작) */}
            <BetaLoginButton className="mt-5" />
            <p className="mt-4 text-[15px] text-muted"><Trans i18nKey="listen.haveAccount" components={{ login: <Link to="/login" state={{ from: `/listen/${id}` }} className="text-lamp-text underline underline-offset-4" /> }} /></p>
          </div>
        ) : render?.status === 'LOCKED' ? (
          // 아직 안 산 유료 블록이 든 남의 조합: 완성본은 담은(산) 뒤에만 (아래 "조합 담기")
          <p className="mt-7 max-w-[34em] text-ink" data-testid="listen-locked">
            {t('listen.locked', { n: combo.collect?.lockedCount ?? 1 })}
          </p>
        ) : (
          <button type="button" className="btn-main mt-7" onClick={request}>{render?.status === 'FAILED' ? t('listen.retry') : t('listen.build')}</button>
        )}

        <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-line pt-5">
          {mine ? (
            <Link to={`/create/${combo.id}`} className="btn-line">{t('listen.edit')}</Link>
          ) : (
            <>
              <CollectComboButton combo={combo} />
              {combo.collect?.collectCount > 0 && <span className="text-[15px] text-muted">{t('combo.collectors', { count: combo.collect.collectCount })}</span>}
            </>
          )}
          <span className="ml-auto flex items-center gap-5">
            <ShareButton combo={combo} mine={mine} onChanged={setCombo} />
            {!mine && (
              <ReportButton target={{ type: 'PLAYLIST', id: combo.id, title: combo.title }} owner={combo.owner?.id ? combo.owner : null} testId="report-combo" />
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

export default ListenPage;
