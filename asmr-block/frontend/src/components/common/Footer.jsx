import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageSwitch from '../../locales/LanguageSwitch';
import { AppBadges } from './ComingSoon';
import { useFeedback } from './Feedback';
import { useGuide } from '../guide/GuideModal';
import { Logo, NAV } from './Header';

function Footer() {
  const { t } = useTranslation();
  const endRef = useRef(null);
  // 맨 아래 줄(언어 고르기)이 보이는 동안은 떠 있는 의견 버튼을 숨김: 휴대폰에서 "English"를 가렸음. 의견 보내기는 바로 위에 있음
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const watch = new IntersectionObserver(([row]) => useFeedback.setState({ atFooter: row.isIntersecting }));
    watch.observe(endRef.current);
    return () => { watch.disconnect(); useFeedback.setState({ atFooter: false }); };
  }, []);
  const link = 'inline-flex min-h-[40px] items-center hover:text-ink';
  return (
    <footer className="mt-28 border-t border-line text-[15px] text-muted sm:mt-36">
      <div className="page pt-14">
        <div className="flex flex-wrap items-start justify-between gap-x-12 gap-y-7">
          <div className="text-ink">
            <Logo />
            <p className="mt-4 max-w-[26em] text-muted">{t('footer.tagline')}</p>
          </div>
          <AppBadges />
        </div>

        <nav aria-label={t('footer.explore')} className="mt-12 flex flex-wrap gap-x-8 text-[16px] text-ink/85">
          {NAV.map((n) => <Link key={n.to} to={n.to} className={link}>{t(n.labelKey)}</Link>)}
          <Link to="/requests" className={link} data-testid="footer-requests">{t('footer.requests')}</Link>
          <Link to="/tingle-test" className={link} data-testid="footer-tingle-test">{t('footer.tingleTest')}</Link>
        </nav>
        <nav aria-label={t('footer.info')} className="mt-3 flex flex-wrap gap-x-7">
          <button type="button" onClick={() => useGuide.getState().show('full')} className={link} data-testid="footer-guide">{t('footer.howTo')}</button>
          <Link to="/guide#glossary" className={link}>{t('footer.glossary')}</Link>
          <Link to="/sell/guide" className={link}>{t('footer.recording')}</Link>
          <button type="button" onClick={() => useFeedback.getState().open()} className={link}>{t('footer.feedback')}</button>
          <Link to="/credits" className={link} data-testid="footer-credits">{t('footer.credits')}</Link>
          <Link to="/terms" className={link}>{t('footer.terms')}</Link>
          <Link to="/privacy" className={`${link} text-ink/85`}>{t('footer.privacy')}</Link>
          <Link to="/delete-account" className={link}>{t('footer.deleteAccount')}</Link>
        </nav>
      </div>
      <div className="page mt-10 flex flex-wrap items-center justify-between gap-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))]" ref={endRef}>
        <p className="text-[14px] text-faint">© ASMR Block · {t('footer.beta')}</p>
        <LanguageSwitch />
      </div>
    </footer>
  );
}

export default Footer;
