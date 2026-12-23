import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import GlassBlock from '../components/brand/GlassBlock';
import { RECORDING_CHECKLIST, RECORDING_DONTS, RECORDING_SECTIONS } from '../lib/recording';
import { RECORDING_CHECKLIST_EN, RECORDING_DONTS_EN, RECORDING_SECTIONS_EN } from '../lib/recording.en';

/** 지금 언어의 녹음 가이드 내용 (한국어 원문은 앱과 글자까지 같은 lib/recording.js) */
function useRecording() {
  const { i18n } = useTranslation();
  return i18n.language === 'en'
    ? { checklist: RECORDING_CHECKLIST_EN, sections: RECORDING_SECTIONS_EN, donts: RECORDING_DONTS_EN }
    : { checklist: RECORDING_CHECKLIST, sections: RECORDING_SECTIONS, donts: RECORDING_DONTS };
}

/**
 * 녹음 가이드: 크리에이터가 휴대폰 하나로 듣기 좋은 블록을 녹음하는 법 (앱 블록 판매 → 녹음 가이드와 같은 내용).
 * PC는 왼쪽에 설명, 오른쪽에 따라다니는 체크. 휴대폰은 체크부터
 */
function RecordingGuidePage() {
  const { t } = useTranslation();
  const { sections, donts } = useRecording();
  return (
    <div className="page pt-10 sm:pt-16">
      <h1 className="h-page">{t('rec.title')}</h1>
      <p className="mt-4 max-w-[36em] text-muted">{t('rec.lead')}</p>

      <div className="mt-10 grid gap-x-20 gap-y-14 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="lg:order-2"><Checklist /></div>
        <div className="min-w-0">
          {sections.map((s) => (
            <section key={s.key} className="mb-12 border-t border-line pt-8" data-testid={`rec-section-${s.key}`}>
              <h2 className="setting-title">{s.title}</h2>
              {s.key === 'mic' && <MicDistance />}
              <Points list={s.points} />
            </section>
          ))}
          <section className="border-t border-line pt-8" data-testid="rec-donts">
            <h2 className="setting-title">{t('rec.dontsTitle')}</h2>
            <Points list={donts} />
            <p className="mt-5 max-w-[42em] text-[15px] leading-relaxed text-faint">{t('rec.dontsNote')}</p>
          </section>
        </div>
      </div>

      <div className="mt-16 border-t border-line pt-10">
        <h2 className="h-section">{t('rec.endTitle')}</h2>
        <p className="mt-3 text-muted">{t('rec.endBody')}</p>
        <Link to="/sell" className="btn-main mt-7" data-testid="rec-go-sell">{t('rec.go')}</Link>
      </div>
    </div>
  );
}

const Points = ({ list }) => (
  <ul className="mt-4 max-w-[42em] space-y-3 text-muted marker:text-faint">
    {list.map((p) => <li key={p} className="ml-[18px] list-disc pl-1.5">{p}</li>)}
  </ul>
);

/** 녹음 버튼 누르기 전 체크 (이 화면에서만, 저장하지 않음) */
function Checklist() {
  const { t } = useTranslation();
  const { checklist } = useRecording();
  const [done, setDone] = useState({});
  const count = checklist.filter((c) => done[c.key]).length;
  const all = count === checklist.length;
  return (
    <section className="border-t border-line pt-8 lg:sticky lg:top-24" data-testid="rec-checklist">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="setting-title">{t('rec.checkTitle')}</h2>
        <span className={`shrink-0 text-[15px] ${all ? 'text-lamp-text' : 'text-faint'}`} data-testid="rec-check-count">{all ? t('rec.ready') : `${count}/${checklist.length}`}</span>
      </div>
      <ul className="mt-4">
        {checklist.map((c) => (
          <li key={c.key}>
            <label className={`flex min-h-[52px] cursor-pointer items-start gap-3.5 py-3 leading-snug transition-colors ${done[c.key] ? 'text-ink' : 'text-muted hover:text-ink'}`}>
              <input type="checkbox" className="check" checked={!!done[c.key]} onChange={() => setDone((d) => ({ ...d, [c.key]: !d[c.key] }))} data-testid={`rec-check-${c.key}`} />
              <span>{c.text}</span>
            </label>
          </li>
        ))}
      </ul>
      {all && <p className="fade-in mt-3 text-[15px] text-lamp-text" role="status">{t('rec.readyMsg')}</p>}
    </section>
  );
}

/** 휴대폰 마이크와 소리 사이 "한 뼘": 책에 기대 놓은 휴대폰(가는 선) — 치수선 — 켜진 블록 */
function MicDistance() {
  const { t } = useTranslation();
  return (
    <div className="mic-art" aria-hidden="true">
      <svg viewBox="0 0 150 150" className="h-[150px] w-[150px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M46 138V80h22v58M51 89h12M51 95h12" className="text-faint" />
        <g transform="rotate(-19 96 138)"><rect x="86" y="24" width="12" height="114" rx="4" /><path d="M98 34v92" className="text-faint" /></g>
        <circle cx="101" cy="137" r="3" style={{ fill: 'var(--dot)' }} stroke="none" /><circle cx="101" cy="137" r="8" style={{ fill: 'var(--dot)' }} opacity="0.2" stroke="none" />
      </svg>
      <span className="mic-line"><span>{t('rec.distance')}</span></span>
      <GlassBlock category={{ code: 'tap.tapping', groupCode: 'tap' }} n={2} u={40} on={0.85} />
      <span className="mic-name">{t('rec.mic')}</span>
      <span className="mic-name mic-name-right">{t('rec.source')}</span>
    </div>
  );
}

export default RecordingGuidePage;
