import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { retryServerNow, useServerStatus } from '../../lib/serverStatus';

/**
 * 머리글 아래 띠: 잠깐 점검 중이에요 / 인터넷에 연결되지 않았어요 + 다시 해 보기 (10초마다 저절로도 확인),
 * 다시 되면 잠깐 "다시 열렸어요 · 새로 고침"
 */
function ServerBanner() {
  const { t } = useTranslation();
  const trouble = useServerStatus((s) => s.trouble);
  const checking = useServerStatus((s) => s.checking);
  const back = useServerStatus((s) => s.back);

  // 다른 탭에 갔다가 돌아오면 바로 다시 확인
  useEffect(() => {
    if (!trouble) return undefined;
    const onVisible = () => { if (document.visibilityState === 'visible') retryServerNow(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [trouble]);

  if (!trouble && !back) return null;
  return (
    <div role="status" aria-live="polite" data-testid={trouble ? 'server-banner' : 'server-back'}
      className="relative z-[48] bg-card-active">
      <div className="page flex min-h-[56px] items-center gap-3 py-2">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${trouble ? 'bg-warn' : 'bg-success'}`} aria-hidden="true" />
        <p className="flex-1 text-[15px] text-ink" data-testid={trouble ? `server-${trouble}` : undefined}>
          {trouble ? t(trouble === 'maintenance' ? 'server.maintenance' : 'server.offline') : t('server.back')}
        </p>
        {trouble ? (
          <button type="button" className="btn-line btn-sm" onClick={() => retryServerNow()} disabled={checking} data-testid="server-retry">
            {t('server.retry')}
          </button>
        ) : (
          <button type="button" className="btn-line btn-sm" onClick={() => window.location.reload()} data-testid="server-reload">
            {t('server.reload')}
          </button>
        )}
      </div>
    </div>
  );
}

export default ServerBanner;
