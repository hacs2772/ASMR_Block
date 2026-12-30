import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listenLabel } from '../../lib/blocks';
import { sleepOptions } from '../../lib/sleep';
import { setSleepTimer, sleepMinutes, usePlayer } from '../../store/playerStore';

/**
 * 듣는 중 잠들기 타이머 바꾸기 (앱 플레이어의 달 버튼과 같음): 남의 조합도, 한 바퀴만 듣는 조합도 고른 시간 동안 반복하고 꺼짐.
 * 지금 듣는 것에만 적용되고 조합에 정해 둔 시간은 그대로
 */
export function useSleepTimer() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  // 휴대폰에서 펼친 줄이 화면 아래로 숨지 않게
  useEffect(() => { if (open) box.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }, [open]);
  const minutes = usePlayer(sleepMinutes);
  const listenMinutes = usePlayer((s) => s.combo?.listenMinutes ?? 0);
  // 타이머가 없을 때: 반복하던 조합은 끄기, 원래 한 번만 듣는 조합은 한 바퀴만
  const name = (m, off) => (m > 0 ? listenLabel(m) : listenMinutes > 0 ? t(off) : t('time.onceAround'));

  const button = (
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="sleep-timer" className="min-h-[44px] text-[15px] text-ink">
      {t('sleepTimer.title')}{' '}
      <span className={`underline decoration-current/40 underline-offset-4 ${minutes > 0 ? 'text-lamp-text' : 'text-muted'}`} data-testid="sleep-timer-now">{name(minutes, 'sleepTimer.isOff')}</span>
    </button>
  );
  const panel = open && (
    <div ref={box} className="fade-in mt-3 scroll-mb-6" data-testid="sleep-timer-options">
      <div className="no-bar -mx-5 flex gap-x-6 overflow-x-auto px-5 pb-1.5 sm:mx-0 sm:flex-wrap sm:px-0" role="radiogroup" aria-label={t('sleepTimer.title')}>
        {[0, ...sleepOptions(listenMinutes)].map((m) => (
          <button key={m} type="button" role="radio" aria-checked={minutes === m} onClick={() => setSleepTimer(m)}
            className={`tab ${minutes === m ? 'tab-on' : ''}`} data-testid={`sleep-timer-${m}`}>{name(m, 'sleepTimer.off')}</button>
        ))}
      </div>
      <p className="text-[14px] text-faint">{minutes > 0 ? t('sleepTimer.hint') : t(listenMinutes > 0 ? 'sleepTimer.hintOff' : 'sleepTimer.hintOnce')}</p>
    </div>
  );
  return { button, panel };
}
