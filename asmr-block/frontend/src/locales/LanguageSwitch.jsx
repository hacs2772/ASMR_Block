import React from 'react';
import { useTranslation } from 'react-i18next';
import authApi from '../api/authApi';
import useAuthStore from '../store/authStore';
import { LANGS, setLang } from '.';

/**
 * 언어 바꾸기 (한국어 ↔ English). compact = 머리글용 작은 글자(누르면 다른 언어로), 아니면 두 개 나란히.
 * 로그인했으면 계정에도 저장 (나중에 알림·메일을 그 언어로)
 */
export default function LanguageSwitch({ compact = false, className = '' }) {
  const { t, i18n } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const current = i18n.resolvedLanguage || i18n.language;
  const choose = (code) => {
    if (code === current) return;
    setLang(code);
    if (isAuthenticated) authApi.updateMe({ language: code }).catch(() => {});
  };

  if (compact) {
    const next = LANGS.find((l) => l.code !== current) || LANGS[0];
    const now = current === 'en' ? 'EN' : 'KO';
    return (
      <button type="button" onClick={() => choose(next.code)} data-testid="lang-toggle"
        aria-label={`${now}, ${t('lang.switchTo', { lang: next.label })}`} title={t('lang.switchTo', { lang: next.label })}
        className={`min-h-[44px] items-center px-2 text-[14px] text-ink/70 hover:text-ink ${className}`}>
        {now}
      </button>
    );
  }
  return (
    <div className={`tabs !gap-5 ${className}`} role="group" aria-label={t('lang.label')}>
      {LANGS.map((l) => (
        <button key={l.code} type="button" onClick={() => choose(l.code)} aria-pressed={current === l.code}
          data-testid={`lang-${l.code}`} className="tab text-[15px]">{l.label}</button>
      ))}
    </div>
  );
}
