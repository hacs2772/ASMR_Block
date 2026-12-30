import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { IoPause, IoPlay } from 'react-icons/io5';
import { Trans, useTranslation } from 'react-i18next';
import { errorMessage, playlistApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import useLangChange from '../locales/useLangChange';
import LoadFailed from '../components/common/LoadFailed';
import BetaLoginButton from '../components/common/BetaLoginButton';
import BlockVideoPanel from '../components/playlist/BlockVideoPanel';
import { CollectComboButton } from '../components/playlist/ComboCard';
import ListenBench from '../components/playlist/ListenBench';
import ShareButton from '../components/playlist/ShareButton';
import { useSleepTimer } from '../components/playlist/SleepTimer';
import TingleMarkButton from '../components/playlist/TingleMarkButton';
import { useNoFabOver } from '../components/common/Feedback';
import { ReportButton } from '../components/common/Report';
import { formatDuration, formatLength, keepFacts, listenLabel } from '../lib/blocks';
import { FADE_SECONDS } from '../lib/sleep';
import useAuthStore from '../store/authStore';
import { dropFromPlayer, loadPlayer, seekPlayer, startPlayer, togglePlayer, usePlayer } from '../store/playerStore';

const isWorking = (r) => r?.status === 'PENDING' || r?.status === 'PROCESSING';

/**
 * 조합 듣기: 완성본(서버가 두 줄을 끊김 없이 합친 파일)을 재생.
 * "얼마나 들을까요?"가 정해져 있으면 한 바퀴를 그 시간 동안 반복하고, 끝에 스르르 작아지며 꺼짐.
 * 소리·타이머·재생 기록은 store/playerStore.js가 맡아서 이 화면을 나가도 이어짐
 */
function ListenPage() {
  // 조합이 바뀌면(담은 복사본으로 넘어갈 때 등) 타이머·재생 기록까지 새로 시작
  const { id } = useParams();
  return <Listen key={id} id={id} />;
}

/** 이 조합이 플레이어에 올라가 있으면 그 내용 */
const loaded = (id) => {
  const s = usePlayer.getState();
  return s.combo && s.url && String(s.combo.id) === String(id) ? s : null;
};

function Listen({ id }) {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuthStore();
  // 듣고 있던 조합이면 플레이어가 아는 것으로 바로 그림 (인터넷이 끊겨 있어도 멈춤 버튼이 보이게)
  const [combo, setCombo] = useState(() => loaded(id)?.combo ?? null);
  const [render, setRender] = useState(() => (loaded(id) ? { status: 'DONE', fileUrl: loaded(id).url } : null));
  const [error, setError] = useState(null); // { message, gone } gone = 지워졌거나 비공개
  const [requesting, setRequesting] = useState(false);
  // 이 조합이 플레이어에 올라가 있을 때만 플레이어의 시간·상태를 보여 줌 (다른 조합을 듣는 중이면 그 소리는 그대로)
  const player = usePlayer();
  const here = String(player.combo?.id) === String(id);
  const playing = here && player.playing;
  const lost = here && player.lost;
  const endsAt = here ? player.endsAt : null;
  // 떠 있는 의견 버튼이 재생·담기 버튼을 가리지 않게 (바닥글에도 의견 보내기가 있음)
  const noFab = useNoFabOver('listen', !!combo);
  // 영상도 같이 보기: 기본은 꺼짐(소리만). 화면을 벗어나거나 잠들기 타이머가 끝나 가면 저절로 꺼짐
  const [showVideo, setShowVideo] = useState(false);
  useEffect(() => {
    const onHide = () => { if (document.hidden) setShowVideo(false); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const load = useCallback(() => {
    setError(null);
    playlistApi.get(id).then((c) => { setCombo(c); setRender(c.render); }).catch((e) => {
      const gone = [400, 403, 404].includes(e?.response?.status);
      if (gone) dropFromPlayer(id);
      if (gone || !loaded(id)) setError({ message: errorMessage(e), gone });
    });
  }, [id]);
  useEffect(load, [load]);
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

  // 완성본이 준비되면 플레이어에 올려 둠. 다른 조합을 듣는 중이면 그대로 두고, 여기서 재생을 누를 때 바꿈
  const ready = (render?.status === 'DONE' && render.fileUrl) || (here && player.started && player.url);
  useEffect(() => {
    if (!combo || !ready) return;
    const now = usePlayer.getState();
    if (now.playing && now.combo?.id !== combo.id) return;
    loadPlayer(combo, ready);
  }, [combo, ready]);
  const toggle = () => {
    if (here) { togglePlayer(); return; }
    loadPlayer(combo, ready);
    startPlayer();
  };
  /** 나무판을 누르거나 끌면 그 시간으로, 멈춰 있었으면 거기서부터 재생 */
  const seekTo = (seconds, play) => {
    if (here) seekPlayer(seconds, play);
    else if (play) toggle();
  };
  const time = here ? { current: player.current, duration: player.duration } : { current: 0, duration: combo?.totalDuration || 0 };
  const left = endsAt ? Math.max(0, Math.round((endsAt - player.now) / 1000)) : null;
  const sleepTimer = useSleepTimer();
  const fading = playing && left !== null && left < FADE_SECONDS;
  useEffect(() => { if (fading) setShowVideo(false); }, [fading]);

  if (error && !error.gone) return <LoadFailed message={error.message} onRetry={load} className="page pt-20 sm:pt-28" />;
  if (error) {
    return (
      <div className="page pt-20 sm:pt-28">
        <h1 className="h-page">{error.message}</h1>
        <p className="mt-3 max-w-[30em] text-muted">{t('listen.goneHint')}</p>
        <Link to="/combos" className="btn-text mt-5"><span>{t('home.combosMore')}</span></Link>
      </div>
    );
  }
  if (!combo) return <BlockLoader className="pt-24" label={t('listen.loading')} />;

  const mine = user && combo.owner?.id === user.id;
  const videoCount = [...(combo.main?.items || []), ...(combo.mix?.items || [])].filter((i) => i.design?.hasVideo).length;
  const working = isWorking(render) || requesting;
  const meta = [
    t('common.loop', { length: formatLength(combo.totalDuration) }),
    combo.listenMinutes > 0 ? t('common.repeatPlay', { time: listenLabel(combo.listenMinutes) }) : null,
  ].filter(Boolean).map(keepFacts).join(', ');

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
              <span>{lost ? t('listen.lost') : left !== null ? t('listen.fadesIn', { time: formatLength(left) }) : formatDuration(time.duration)}</span>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
              <TingleMarkButton combo={combo} seconds={time.current} />
              {here && sleepTimer.button}
              {videoCount > 0 && (
                <button type="button" onClick={() => setShowVideo((v) => !v)} aria-pressed={showVideo} data-testid="video-toggle"
                  className="flex min-h-[44px] items-center gap-3 text-[15px] text-ink">
                  <span className={`switch ${showVideo ? 'switch-on' : ''}`} />
                  <span>{t('listen.videoToggle')} <span className="text-faint">{t('listen.videoCount', { count: videoCount })}</span></span>
                </button>
              )}
            </div>
            {(here && sleepTimer.panel) || <p className="mt-3 text-[14px] text-faint">{t('tingleMark.hint')}</p>}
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
