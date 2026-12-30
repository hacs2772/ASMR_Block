import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDuration } from '../../lib/blocks';
import { clock, FADE_SECONDS, fitPeaks, moveHandle, nearestHandle, timeAt } from '../../lib/trim';
import { quiet } from '../../lib/sound';
import { useNoFabOver } from '../common/Feedback';

const KEY_STEP = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };

/**
 * 업로드 "구간 고르기": 파형 위 손잡이 두 개(시작·끝)를 끌거나, 가운데를 끌어 구간째 옮김. 빈 곳을 누르면 가까운 손잡이가 그리로.
 * ±1초 버튼, 손잡이에서 ←/→ 1초(Shift 10초). ▶ 고른 부분 듣기 · 끝 5초 듣기 (재생선은 DOM에 직접, 다시 그리지 않음)
 * 계산은 lib/trim.js (앱 lib/trim.ts와 같은 규칙)
 */
function Trimmer({ src, duration, peaks, range, onChange, min, max, video = false, clicksCut = false }) {
  const { t } = useTranslation();
  const noFab = useNoFabOver('trimmer'); // 의견 버튼이 오른쪽 손잡이를 덮지 않게
  const trackRef = useRef(null);
  const audioRef = useRef(null);
  const headRef = useRef(null);
  const dragRef = useRef(null);
  const rangeRef = useRef(range);
  rangeRef.current = range;
  const [width, setWidth] = useState(600);
  const [playing, setPlaying] = useState(false);
  const rules = { duration, min, max };

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 고른 부분 듣기: 끝에 닿으면 멈춤 (손잡이를 옮겨도 최신 끝으로)
  useEffect(() => {
    if (!playing) return undefined;
    let raf;
    const tick = () => {
      const a = audioRef.current;
      if (!a) return;
      if (a.currentTime >= rangeRef.current.end || a.ended || a.paused) {
        a.pause();
        setPlaying(false);
        return;
      }
      if (headRef.current) headRef.current.style.left = `${(a.currentTime / duration) * 100}%`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration]);
  useEffect(() => {
    const a = audioRef.current;
    return () => a?.pause();
  }, [src]);

  const play = async (from) => {
    const a = audioRef.current;
    if (!a) return;
    quiet();
    a.currentTime = from;
    if (headRef.current) headRef.current.style.left = `${(from / duration) * 100}%`;
    try {
      await a.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };
  const stop = () => {
    audioRef.current?.pause();
    setPlaying(false);
  };

  const timeOf = (e) => {
    const rect = trackRef.current.getBoundingClientRect();
    return timeAt(e.clientX - rect.left, rect.width, duration);
  };
  const begin = (which) => (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const at = timeOf(e);
    let mode = which;
    if (which === 'track') {
      mode = nearestHandle(rangeRef.current, at);
      const next = moveHandle(rangeRef.current, mode, at, rules);
      onChange(next);
      showFrame(next, mode);
    }
    dragRef.current = { mode, offset: mode === 'move' ? at - rangeRef.current.start : 0 };
    trackRef.current.setPointerCapture?.(e.pointerId);
  };
  // 영상이면 멈춰 있을 때 손잡이를 옮기는 곳의 장면을 보여 줌
  const showFrame = (next, mode) => {
    const a = audioRef.current;
    if (video && a && a.paused) a.currentTime = mode === 'end' ? next.end : next.start;
  };
  const onMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const at = timeOf(e);
    const next = moveHandle(rangeRef.current, drag.mode, drag.mode === 'move' ? at - drag.offset : at, rules);
    onChange(next);
    showFrame(next, drag.mode);
  };
  const endDrag = () => { dragRef.current = null; };
  const step = (which, seconds) => {
    const next = moveHandle(range, which, range[which] + seconds, rules);
    onChange(next);
    showFrame(next, which);
  };
  const onKey = (which) => (e) => {
    const dir = KEY_STEP[e.key];
    if (!dir) return;
    e.preventDefault();
    step(which, Math.abs(dir) === 10 ? dir : dir * (e.shiftKey ? 10 : 1));
  };

  const bars = fitPeaks(peaks, Math.max(40, Math.min(peaks.length, Math.floor(width / 3))));
  const pct = (sec) => `${(sec / duration) * 100}%`;
  const length = range.end - range.start;

  return (
    <div ref={noFab} data-testid="trimmer">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-medium">{t('trim.title')}</p>
        <p className="text-[15px] text-muted">
          <span className="tabular-nums text-ink" data-testid="trim-length">{formatDuration(length)}</span> / {t('trim.total', { time: formatDuration(duration) })}
        </p>
      </div>

      {video && (
        <video ref={audioRef} src={src} preload="auto" playsInline onPause={() => setPlaying(false)}
          className="mb-4 aspect-video w-full rounded-[10px] bg-black object-contain" data-testid="trim-video" />
      )}
      {/* 파형: 고른 부분에만 불이 켜짐 */}
      <div ref={trackRef} className="trim relative h-24 cursor-pointer touch-none select-none"
        onPointerDown={begin('track')} onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag} data-testid="trim-track">
        <svg viewBox={`0 0 ${bars.length} 100`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {bars.map((p, i) => {
            const at = ((i + 0.5) / bars.length) * duration;
            const h = Math.max(3, p * 84);
            return (
              <rect key={i} x={i + 0.22} width={0.56} y={(100 - h) / 2} height={h}
                className={at >= range.start && at <= range.end ? 'fill-lamp' : 'fill-line-strong'} />
            );
          })}
        </svg>
        <div className="absolute inset-y-0 cursor-grab bg-lamp-soft active:cursor-grabbing"
          style={{ left: pct(range.start), width: pct(length) }} onPointerDown={begin('move')} data-testid="trim-region" />
        {['start', 'end'].map((which) => (
          <div key={which} role="slider" tabIndex={0} aria-label={which === 'start' ? t('trim.startHandle') : t('trim.endHandle')}
            aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(range[which])} aria-valuetext={clock(range[which])}
            onPointerDown={begin(which)} onKeyDown={onKey(which)} data-testid={`trim-handle-${which}`}
            className="trim-handle" style={{ left: pct(range[which]) }}><span /></div>
        ))}
        <div ref={headRef} className={`pointer-events-none absolute inset-y-0 z-20 w-px bg-paper ${playing ? '' : 'hidden'}`} />
      </div>

      {clicksCut && <p className="mt-3 text-[15px] leading-relaxed text-muted" data-testid="trim-clicks">{t('trim.clicksCut')}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-2">
        <Nudge label={t('trim.start')} value={range.start} onStep={(s) => step('start', s)} testId="trim-start" />
        <Nudge label={t('trim.end')} value={range.end} onStep={(s) => step('end', s)} testId="trim-end" />
        <span className="flex items-center gap-x-6 sm:ml-auto">
          <button type="button" className="btn-line btn-sm" onClick={playing ? stop : () => play(range.start)} data-testid="trim-play">{playing ? t('trim.pause') : t('trim.playPart')}</button>
          <button type="button" className="btn-text" onClick={() => play(Math.max(range.start, range.end - 5))}><span>{t('trim.playEnd')}</span></button>
        </span>
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-faint">
        {t('trim.help')}{video ? ` ${t('trim.helpVideo')}` : ''} {t('trim.helpFade', { seconds: FADE_SECONDS })}
      </p>
      {!video && <audio ref={audioRef} src={src} preload="auto" onPause={() => setPlaying(false)} />}
    </div>
  );
}

function Nudge({ label, value, onStep, testId }) {
  const { t } = useTranslation();
  const button = 'flex h-11 min-w-[44px] items-center justify-center text-[15px] text-lamp-text hover:text-ink';
  return (
    <div className="flex items-center text-[15px]">
      <span className="text-muted">{label}</span>
      <button type="button" className={button} onClick={() => onStep(-1)} aria-label={t('trim.back1', { label })}>{t('trim.minus1')}</button>
      <span className="min-w-[52px] text-center tabular-nums" data-testid={testId}>{clock(value)}</span>
      <button type="button" className={button} onClick={() => onStep(1)} aria-label={t('trim.fwd1', { label })}>{t('trim.plus1')}</button>
    </div>
  );
}

export default Trimmer;
