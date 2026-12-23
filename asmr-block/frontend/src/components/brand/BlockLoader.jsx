import React from 'react';
import GlassBlock from './GlassBlock';
import i18n from '../../locales';

const SOUNDS = [{ code: 'rain.sea' }, { code: 'nature.fire' }, { code: 'tap.keyboard' }];

/** 불러오는 중: 유리 블록 셋에 왼쪽부터 차례로 불이 켜짐 (앱 BlockLoader와 같음) */
function BlockLoader({ label = i18n.t('common.loading'), small = false, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-5 ${small ? 'py-6' : 'py-10'} ${className}`} role="progressbar" aria-label={label}>
      <div className="loader-row" style={{ '--u': small ? '16px' : '24px' }}>
        {SOUNDS.map((c) => <GlassBlock key={c.code} category={c} n={2} />)}
      </div>
      {!small && <p className="text-[15px] text-muted">{label}</p>}
    </div>
  );
}

export default BlockLoader;
