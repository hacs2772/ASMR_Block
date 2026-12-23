import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { AppBadges } from '../common/ComingSoon';
import { isStandalone, useInstall } from '../common/Install';
import pcListenKo from '../../assets/app/pc_a_ko.webp';
import pcHomeKo from '../../assets/app/pc_b_ko.webp';
import pcMakeKo from '../../assets/app/pc_c_ko.webp';
import phListenKo from '../../assets/app/ph_a_ko.webp';
import phHomeKo from '../../assets/app/ph_b_ko.webp';
import phMakeKo from '../../assets/app/ph_c_ko.webp';
import pcListenEn from '../../assets/app/pc_a_en.webp';
import pcHomeEn from '../../assets/app/pc_b_en.webp';
import pcMakeEn from '../../assets/app/pc_c_en.webp';
import phListenEn from '../../assets/app/ph_a_en.webp';
import phHomeEn from '../../assets/app/ph_b_en.webp';
import phMakeEn from '../../assets/app/ph_c_en.webp';

const SCREENS = [['listen', 'home.appListen'], ['home', 'home.appHome'], ['make', 'home.appMake']];
/** 휴대폰에 든 화면은 진짜 앱을 찍은 것 (한국어·영어): [넓은 화면, 휴대폰] */
const PHOTOS = {
  ko: { listen: [pcListenKo, phListenKo], home: [pcHomeKo, phHomeKo], make: [pcMakeKo, phMakeKo] },
  en: { listen: [pcListenEn, phListenEn], home: [pcHomeEn, phHomeEn], make: [pcMakeEn, phMakeEn] },
};

/** 앱 소개: 같은 협탁에 세워 둔 휴대폰 사진. 글자 탭을 누르면 휴대폰 화면만 바뀜 (둘째·셋째 화면은 화면 자리만 있는 투명 그림) */
function AppSection() {
  const { t, i18n } = useTranslation();
  const [screen, setScreen] = useState('listen');
  const photos = i18n.language === 'en' ? PHOTOS.en : PHOTOS.ko;
  const layer = (key) => (
    <picture key={photos[key][0]}>
      <source media="(max-width: 560px)" srcSet={photos[key][1]} />
      <img src={photos[key][0]} alt="" loading="lazy" className={`app-photo transition-opacity duration-500 ${screen === key ? 'opacity-100' : 'opacity-0'}`} />
    </picture>
  );
  return (
    <section className="app-section" data-testid="home-app">
      <picture>
        <source media="(max-width: 560px)" srcSet={photos.listen[1]} />
        <img src={photos.listen[0]} alt={t('home.appAlt')} loading="lazy" className="app-photo" />
      </picture>
      {layer('home')}
      {layer('make')}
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
