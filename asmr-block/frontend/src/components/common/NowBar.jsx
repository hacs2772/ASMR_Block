import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { usePreviewStore } from '../../hooks/usePreview';
import { photoOf } from '../../lib/glass';

/** 지금 들리는 소리: 어디로 내려가도 바로 끌 수 있게 아래에 작은 띠 (미리듣기·첫 화면 장면). Esc로도 끔 */
function NowBar() {
  const { t } = useTranslation();
  const now = usePreviewStore((s) => s.now);
  const stop = usePreviewStore((s) => s.stop);
  useEffect(() => {
    if (!now) return undefined;
    const onKey = (e) => e.key === 'Escape' && stop();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [now, stop]);
  if (!now) return null;
  return (
    <div role="status" data-testid="now-bar" style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      className="fade-in fixed inset-x-4 z-[45] flex items-center gap-3.5 rounded-[13px] bg-card-active p-2 pl-2.5 shadow-[0_0_0_1px_rgba(245,240,231,.16),0_18px_50px_rgba(0,0,0,.6)] sm:left-auto sm:right-8 sm:max-w-sm">
      <span className={`block h-10 w-14 shrink-0 rounded-[7px] bg-cover bg-center ${now.cover ? '' : `ph ph-${photoOf(now.category)}`}`}
        style={now.cover ? { backgroundImage: `url("${String(now.cover).replace(/["\\\n]/g, encodeURIComponent)}")` } : undefined} aria-hidden="true" />
      <span className="min-w-0 flex-1 text-[15px] leading-snug">
        <span className="block truncate font-medium">{now.title}</span>
        <span className="block text-[13px] text-muted">{t('misc.nowPlaying')}</span>
      </span>
      <button type="button" className="btn-line btn-sm shrink-0" onClick={stop} data-testid="now-stop">{t('misc.turnOff')}</button>
    </div>
  );
}

export default NowBar;
