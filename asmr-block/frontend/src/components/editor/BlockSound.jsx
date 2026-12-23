import React from 'react';
import { useTranslation } from 'react-i18next';
import { PAN_OPTIONS, panOf, VOLUME_OPTIONS, volumeOf } from '../../lib/editorLogic';

/** 고른 블록만의 들리는 곳(왼쪽 귀·양쪽·오른쪽 귀)·크기 (V29, 앱 ActionPanel SoundRow와 같음) */
function BlockSound({ item, onChange }) {
  const { t } = useTranslation();
  const pan = panOf(item);
  const volume = volumeOf(item);
  return (
    <div data-testid="block-sound">
      <div className="flex flex-wrap gap-x-12">
        <div className="flex flex-wrap items-center gap-x-5 sm:gap-x-6" role="group" aria-label={t('blockSound.position')}>
          <span className="pb-2 text-[15px] text-faint">{t('blockSound.position')}</span>
          {PAN_OPTIONS.map((o) => (
            <button key={o.key} type="button" className="tab" aria-pressed={pan === o.value}
              onClick={() => onChange({ pan: o.value })} data-testid={`pan-${o.key}`}>{t(`blockSound.${o.key}`)}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 sm:gap-x-6" role="group" aria-label={t('blockSound.size')}>
          <span className="pb-2 text-[15px] text-faint">{t('blockSound.size')}</span>
          {VOLUME_OPTIONS.map((v) => (
            <button key={v} type="button" className="tab" aria-pressed={volume === v}
              onClick={() => onChange({ volume: v })} data-testid={`vol-${v}`}>{t(`blockSound.v${v}`)}</button>
          ))}
        </div>
      </div>
      {pan !== 0 && <p className="mt-1 text-[14px] text-faint">{t('blockSound.note')}</p>}
    </div>
  );
}

export default BlockSound;
