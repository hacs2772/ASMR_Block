import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Bench, { benchEdge, benchUnit } from '../components/brand/Bench';
import { useGuide } from '../components/guide/GuideModal';
import useWidth from '../hooks/useWidth';

/** 단어장: 키 → 사전 guide.words.{key} (word·body). 한국어 화면에서는 영어 이름도 작게 */
const WORDS = [
  { key: 'tingle', en: 'Tingle' }, { key: 'trigger', en: 'Trigger' }, { key: 'layered', en: 'Layered' },
  { key: 'noTalking', en: 'No talking' }, { key: 'tapping', en: 'Tapping' }, { key: 'mouth', en: 'Mouth sounds' },
];
const STEPS = ['s1', 's2', 's3', 's4'];
/** 설명 아래 나무판: 탭핑·바스락·촛불(귓속말) 위에 빗소리를 겹친 조합 */
const EXAMPLE = {
  main: [{ code: 'tap.tapping', duration: 240 }, { code: 'crinkle.leaf', duration: 180 }, { code: 'whisper.whisper', duration: 240 }, { code: 'scratch.brush', duration: 180 }, { code: 'tap.keyboard', duration: 240 }],
  mix: [{ code: 'rain.rain', duration: 360, startSeconds: 180 }, { code: 'nature.fire', duration: 240, startSeconds: 660 }],
};

/** 팅글 가이드: 처음 온 사람을 위한 설명 · 쓰는 법 · 단어장 (앱의 ? 도움말과 같은 내용) */
function GuidePage() {
  const { t, i18n } = useTranslation();
  const { hash } = useLocation();
  const [ref, width] = useWidth();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash]);
  const u = benchUnit(width);

  return (
    <div className="pt-10 sm:pt-16">
      <div className="page">
        <h1 className="h-page">{t('guide.title')}</h1>
        <p className="mt-4 max-w-[40em] text-muted">{t('guide.lead')}</p>
        <Link to="/tingle-test" className="btn-text mt-4" data-testid="guide-tingle-test"><span>{t('tingleTest.entry')}</span></Link>
      </div>
      <div ref={ref} className="mt-2">
        {width > 0 && <Bench combo={EXAMPLE} u={u} glow className="bench-wide bench-cut bench-lit" style={{ '--s': benchEdge(width) / u, '--h': 7.4 }} />}
      </div>

      <div className="page mt-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-1">
          <h2 className="h-section">{t('guide.howTitle')}</h2>
          <button type="button" className="btn-text" onClick={() => useGuide.getState().show('full')} data-testid="guide-replay"><span>{t('guide.replay')}</span></button>
        </div>
        <dl className="rows">
          {STEPS.map((s) => (
            <div key={s} className="grid gap-x-16 gap-y-1 py-5 lg:grid-cols-[300px_minmax(0,1fr)]">
              <dt className="text-[18px]">{t(`guide.steps.${s}.title`)}</dt>
              <dd className="max-w-[42em] text-muted">{t(`guide.steps.${s}.body`)}</dd>
            </div>
          ))}
        </dl>

        <h2 id="glossary" className="h-section mb-6 mt-20 scroll-mt-24">{t('guide.glossary')}</h2>
        <dl className="grid gap-x-16 sm:grid-cols-2">
          {WORDS.map((w) => (
            <div key={w.key} className="border-t border-line py-5">
              <dt className="font-display text-[23px] leading-snug tracking-[-0.03em]">
                {t(`guide.words.${w.key}.word`)}
                {i18n.language !== 'en' && <span className="ml-2.5 font-sans text-[14px] tracking-normal text-faint">{w.en}</span>}
              </dt>
              <dd className="mt-1.5 text-muted">{t(`guide.words.${w.key}.body`)}</dd>
            </div>
          ))}
        </dl>
        <Link to="/create" className="btn-main mt-10" data-testid="make-combo">{t('guide.build')}</Link>
      </div>
    </div>
  );
}

export default GuidePage;
