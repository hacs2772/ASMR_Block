import React from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { setLang } from '../locales';
import { CONTACT_EMAIL } from '../content/contact';
import useAuthStore from '../store/authStore';
import * as LEGAL_KO from '../content/legal.ko';
import * as LEGAL_EN from '../content/legal.en';

/**
 * 개인정보 처리방침 · 이용약관 (베타판, 쉬운 말로). 글은 content/legal.ko.js(원문) · legal.en.js(영어 번역, 원문이 우선)
 * ⚠ 정식 출시·유료 결제 전에 전문가 확인을 받고, 사업자 등록 후 운영자 정보를 채울 것
 */
export { CONTACT_EMAIL };

const useLegal = () => {
  const { i18n } = useTranslation();
  return i18n.language === 'en' ? LEGAL_EN : LEGAL_KO;
};

const LINK = 'text-lamp-text underline decoration-lamp-text/40 underline-offset-4 hover:decoration-current';

function LegalLayout({ doc, other }) {
  const { t } = useTranslation();
  const { EFFECTIVE, NOTICE } = useLegal();
  return (
    <div className="page pt-10 sm:pt-16">
      <div className="max-w-[720px]">
        <h1 className="h-page">{doc.title}</h1>
        <p className="mt-3 text-[15px] text-faint">{t('legal.version', { date: EFFECTIVE })}</p>
        {NOTICE && (
          <p className="mt-6 border-y border-line py-4 text-[15px] leading-relaxed text-muted" data-testid="legal-notice">
            {NOTICE.text}{' '}
            <button type="button" className={LINK} onClick={() => setLang('ko')}>{NOTICE.original}</button>
          </p>
        )}
        <p className="mt-8 text-muted">{doc.intro}</p>
        {doc.sections.map((s, i) => (
          <Section key={s.title} n={i + 1} title={s.title}>{s.body}</Section>
        ))}
        <p className="mt-14 break-words border-t border-line pt-6 text-[15px] text-muted">
          <Trans i18nKey="legal.contact" values={{ email: CONTACT_EMAIL }}
            components={{ mail: <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>{CONTACT_EMAIL}</a> }} />
          {' '}{other}
        </p>
      </div>
    </div>
  );
}

function Section({ n, title, children }) {
  return (
    <section className="mt-11">
      <h2 className="mb-3 font-sans text-[18px] font-semibold tracking-normal">{n}. {title}</h2>
      <div className="space-y-2.5 text-muted [&_a]:underline [&_a]:underline-offset-4 [&_b]:font-medium [&_b]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 marker:[&_li]:text-faint">{children}</div>
    </section>
  );
}

export function PrivacyPage() {
  const { t } = useTranslation();
  const { PRIVACY } = useLegal();
  return (
    <LegalLayout doc={PRIVACY} other={<Link to="/terms" className={LINK}>{t('legal.viewTerms')}</Link>} />
  );
}

export function TermsPage() {
  const { t } = useTranslation();
  const { TERMS } = useLegal();
  return (
    <LegalLayout doc={TERMS} other={<Link to="/privacy" className={LINK}>{t('legal.viewPrivacy')}</Link>} />
  );
}

/**
 * 계정 삭제 안내 (로그인 없이도 열림) — 구글 플레이가 요구하는 "앱 밖에서 계정 삭제를 요청하는 웹 페이지".
 * 앱·웹 "회원 탈퇴"로 바로 지우거나, 로그인이 안 되면 메일로. 지워지는 것·남는 것은 개인정보 처리방침과 같게
 */
export function DeleteAccountPage() {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const list = (keys) => <ul className="space-y-2.5">{keys.map((k) => <li key={k}>{t(`deleteAccount.${k}`)}</li>)}</ul>;
  return (
    <div className="page pt-10 sm:pt-16" data-testid="delete-account">
      <div className="max-w-[720px]">
        <h1 className="h-page">{t('deleteAccount.title')}</h1>
        <p className="mt-4 text-muted">{t('deleteAccount.lead')}</p>
        <Link to={isAuthenticated ? '/profile' : '/login'} state={isAuthenticated ? undefined : { from: '/profile' }}
          className="btn-line mt-7" data-testid="delete-account-go">
          {isAuthenticated ? t('deleteAccount.goProfile') : t('deleteAccount.goLogin')}
        </Link>
        <Section n={1} title={t('deleteAccount.howTitle')}>
          {list(['stepApp', 'stepWeb'])}
          <p className="break-words">{t('deleteAccount.stepMail', { email: CONTACT_EMAIL })}</p>
          <p className="break-words">{t('deleteAccount.stepSubscription')}</p>
        </Section>
        <Section n={2} title={t('deleteAccount.deletedTitle')}>{list(['deleted1', 'deleted2', 'deleted3', 'deleted4'])}</Section>
        <Section n={3} title={t('deleteAccount.keptTitle')}>{list(['kept1', 'kept2', 'kept3'])}</Section>
        <p className="mt-14 border-t border-line pt-6 text-[15px]"><Link to="/privacy" className={LINK}>{t('deleteAccount.more')}</Link></p>
      </div>
    </div>
  );
}
