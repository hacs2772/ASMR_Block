import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { AppBadges } from '../common/ComingSoon';
import { isStandalone, useInstall } from '../common/Install';
import pcListen from '../../assets/app/pc_a.webp';
import pcHome from '../../assets/app/pc_b.webp';
import pcMake from '../../assets/app/pc_c.webp';
import phListen from '../../assets/app/ph_a.webp';
import phHome from '../../assets/app/ph_b.webp';
import phMake from '../../assets/app/ph_c.webp';

const SCREENS = [['listen', 'home.appListen'], ['home', 'home.appHome'], ['make', 'home.appMake']];

/** 앱 소개: 같은 협탁에 세워 둔 휴대폰 사진. 글자 탭을 누르면 휴대폰 화면만 바뀜 (둘째·셋째 화면은 화면 자리만 있는 투명 그림) */
function AppSection() {
  const { t } = useTranslation();
  const [screen, setScreen] = useState('listen');
  const layer = (key, wide, tall) => (
    <picture>
      <source media="(max-width: 560px)" srcSet={tall} />
      <img src={wide} alt="" loading="lazy" className={`app-photo transition-opacity duration-500 ${screen === key ? 'opacity-100' : 'opacity-0'}`} />
    </picture>
  );
  return (
    <section className="app-section" data-testid="home-app">
      <picture>
        <source media="(max-width: 560px)" srcSet={phListen} />
        <img src={pcListen} alt={t('home.appAlt')} loading="lazy" className="app-photo" />
      </picture>
      {layer('home', pcHome, phHome)}
      {layer('make', pcMake, phMake)}
      <div className="app-words page">
        <h2 className="h-section sm:text-[clamp(34px,3.6vw,48px)]"><Trans i18nKey="home.appTitle" components={{ br: <br /> }} /></h2>
        <p className="mt-4 max-w-[23em] text-ink/80 max-[900px]:max-w-[17em] max-[560px]:max-w-none">{t('home.appBody')}</p>
        <div className="tabs mt-3 sm:mt-5" role="group" aria-label={t('home.appScreens')}>
          {SCREENS.map(([key, label]) => (
            <button key={key} type="button" className="tab" aria-pressed={screen === key} onClick={() => setScreen(key)}>{t(label)}</button>
          ))}
        </div>
        <div className="app-get">
          <AppBadges />
          {!isStandalone() && <button type="button" className="btn-text mt-1" onClick={() => useInstall.getState().open()}><span>{t('home.appInstall')}</span></button>}
        </div>
      </div>
    </section>
  );
}

export default AppSection;
