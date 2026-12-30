import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

/** 목록을 못 받았을 때 (인터넷 끊김·점검 중): "아직 없어요"로 잘못 보이지 않게 이유 + 다시 해 보기. 인터넷이 돌아오면 저절로도 */
function LoadFailed({ message, onRetry, className = '' }) {
  const { t } = useTranslation();
  const retry = useRef(onRetry);
  retry.current = onRetry;
  useEffect(() => {
    const again = () => retry.current();
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, []);
  return (
    <div className={className} data-testid="load-failed">
      <p className="text-ink">{t('misc.loadFailed')}</p>
      <p className="mt-1 text-[15px] text-muted">{message}</p>
      <button type="button" className="btn-line mt-5" onClick={onRetry} data-testid="load-retry">{t('server.retry')}</button>
    </div>
  );
}

export default LoadFailed;
