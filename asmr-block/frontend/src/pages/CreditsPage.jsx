import React from 'react';
import { useTranslation } from 'react-i18next';
import { CREDITS } from '../lib/credits';

/** 소리와 사진 출처 (바닥글에서). CC BY 저작물은 이름·라이선스·원본 주소를 꼭 보여 줌 */
function CreditsPage() {
  const { t } = useTranslation();
  return (
    <div className="page max-w-3xl pt-12 sm:pt-16">
      <h1 className="h-page">{t('credits.title')}</h1>
      <p className="mt-4 text-muted">{t('credits.lead')}</p>
      {['sound', 'photo', 'texture'].map((kind) => (
        <section key={kind} className="mt-12">
          <h2 className="text-[24px]">{t(`credits.${kind}`)}</h2>
          <ul className="rows mt-4">
            {CREDITS.filter((c) => c.kind === kind).map((c) => (
              <li key={c.what} className="grid gap-x-6 gap-y-0.5 py-3.5 sm:grid-cols-[9rem_1fr_auto]">
                <span>{t(`credits.what.${c.what}`)}</span>
                <span className="break-words text-muted">
                  <a href={c.url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">{c.by}</a>
                  {c.changed && <span className="block text-[14px] text-faint">{t('credits.changed')}</span>}
                </span>
                {c.licenseUrl
                  ? <a href={c.licenseUrl} target="_blank" rel="noreferrer" className="text-[15px] text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">{c.license}</a>
                  : <span className="text-[15px] text-muted">{c.license}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default CreditsPage;
