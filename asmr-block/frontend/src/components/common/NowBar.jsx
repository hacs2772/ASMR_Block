import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { IoCloseOutline, IoPause, IoPlay } from 'react-icons/io5';
import { useTranslation } from 'react-i18next';
import { usePreviewStore } from '../../hooks/usePreview';
import { formatLength } from '../../lib/blocks';
import { photoOf } from '../../lib/glass';
import { closePlayer, togglePlayer, usePlayer } from '../../store/playerStore';
import { categoryOfItem, coverOfItem } from '../brand/Bench';

/** 띠에 플레이어를 보여 줄지: 한 번 튼 조합이 있고, 그 조합의 듣기 화면이 아닐 때 */
export function usePlayerBar() {
  const { pathname } = useLocation();
  return usePlayer((s) => s.started && pathname !== `/listen/${s.combo?.id}`);
}

const Photo = ({ cover, category }) => (
  <span className={`block h-10 w-14 shrink-0 rounded-[7px] bg-cover bg-center ${cover ? '' : `ph ph-${photoOf(category)}`}`}
    style={cover ? { backgroundImage: `url("${String(cover).replace(/["\\\n]/g, encodeURIComponent)}")` } : undefined} aria-hidden="true" />
);
const BAR = 'fade-in fixed inset-x-4 z-[45] flex items-center rounded-[13px] bg-card-active p-2 pl-2.5 shadow-[0_0_0_1px_rgba(245,240,231,.16),0_18px_50px_rgba(0,0,0,.6)] sm:left-auto sm:right-8';
const BOTTOM = { bottom: 'calc(1.25rem + env(safe-area-inset-bottom))' };

/** 지금 들리는 소리: 어느 화면에서나 바로 끌 수 있게 아래에 작은 띠. 미리듣기(블록·첫 화면 장면)가 먼저, 없으면 듣던 조합 */
function NowBar() {
  const preview = usePreviewStore((s) => s.now);
  const player = usePlayerBar();
  if (preview) return <PreviewBar now={preview} />;
  return player ? <PlayerBar /> : null;
}

/** 잠깐 뜨는 안내 글: 아래 띠가 있으면 그 위에 (멈춤 버튼을 가리지 않게) */
export function Toasts() {
  const preview = usePreviewStore((s) => !!s.now);
  const player = usePlayerBar();
  return (
    <ToastContainer position="bottom-center" autoClose={2800} hideProgressBar theme="dark"
      style={{ marginBottom: `calc(${preview || player ? '5.5rem' : '0px'} + env(safe-area-inset-bottom))` }} />
  );
}

/** 미리듣기. Esc로도 끔 */
function PreviewBar({ now }) {
  const { t } = useTranslation();
  const stop = usePreviewStore((s) => s.stop);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && stop();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stop]);
  return (
    <div role="status" data-testid="now-bar" style={BOTTOM} className={`${BAR} gap-3.5 sm:max-w-sm`}>
      <Photo cover={now.cover} category={now.category} />
      <span className="min-w-0 flex-1 text-[15px] leading-snug">
        <span className="block truncate font-medium">{now.title}</span>
        <span className="block text-[13px] text-muted">{t('misc.nowPlaying')}</span>
      </span>
      <button type="button" className="btn-line btn-sm shrink-0" onClick={stop} data-testid="now-stop">{t('misc.turnOff')}</button>
    </div>
  );
}

/** 듣던 조합 (앱의 미니 플레이어): 누르면 듣기 화면, 멈춤·재생, 닫기 */
function PlayerBar() {
  const { t } = useTranslation();
  const combo = usePlayer((s) => s.combo);
  const playing = usePlayer((s) => s.playing);
  const lost = usePlayer((s) => s.lost);
  // 남은 시간은 분으로만 (1초마다 바뀌면 잠들기 전에 눈에 거슬림)
  const minutes = usePlayer((s) => (s.playing && s.endsAt ? Math.max(1, Math.round((s.endsAt - s.now) / 60000)) : null));
  const first = combo.main?.items?.[0] || {};
  const state = lost ? t('listen.lost') : !playing ? t('misc.paused') : minutes ? t('listen.fadesIn', { time: formatLength(minutes * 60) }) : t('misc.nowPlaying');
  return (
    <>
      {/* 바닥글 마지막 줄(언어 고르기)이 띠에 가리지 않게 자리를 비워 둠 */}
      <div className="h-24 shrink-0" aria-hidden="true" />
      <div role="region" aria-label={t('misc.playerBar')} data-testid="player-bar" style={BOTTOM} className={`${BAR} gap-1 sm:w-[24rem]`}>
        <Link to={`/listen/${combo.id}`} className="flex min-w-0 flex-1 items-center gap-3.5" data-testid="player-bar-open">
          <Photo cover={coverOfItem(first)} category={categoryOfItem(first)} />
          <span className="min-w-0 flex-1 text-[15px] leading-snug">
            <span className="block truncate font-medium">{combo.title}</span>
            <span className="block truncate text-[13px] text-muted">{state}</span>
          </span>
        </Link>
        <button type="button" onClick={togglePlayer} aria-label={t(playing ? 'listen.pause' : 'listen.play')} data-testid="player-bar-toggle"
          className="flex h-11 w-11 shrink-0 items-center justify-center text-lamp-text">{playing ? <IoPause size={23} /> : <IoPlay size={23} />}</button>
        <button type="button" onClick={closePlayer} aria-label={t('misc.closePlayer')} data-testid="player-bar-close"
          className="flex h-11 w-10 shrink-0 items-center justify-center text-muted hover:text-ink"><IoCloseOutline size={23} /></button>
      </div>
    </>
  );
}

export default NowBar;
