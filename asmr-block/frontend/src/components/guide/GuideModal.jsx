import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { GUIDE_KEYS, GUIDE_STEPS, guideSeen, markGuideSeen } from '../../lib/guide';
import { GUIDE_STEPS_EN } from '../../lib/guide.en';
import Dialog from '../common/Dialog';
import GuideArt from './GuideArt';

/** 지금 열린 사용법 안내 (welcome · editor · full). 어디서든 useGuide.getState().show('full')로 다시 보기 */
export const useGuide = create((set, get) => ({
  open: null,
  show: (which) => set({ open: which }),
  close: () => {
    const which = get().open;
    if (which === 'full') markGuideSeen('welcome');
    else if (which && GUIDE_KEYS[which]) markGuideSeen(which);
    set({ open: null });
  },
}));

/** 처음이면(아직 안 봤으면) 저절로 열기 */
export function useFirstRunGuide(which, enabled = true) {
  useEffect(() => {
    if (!enabled || guideSeen(which)) return undefined;
    // 화면이 먼저 보이고 나서 살짝 늦게
    const timer = setTimeout(() => {
      if (useGuide.getState().open === null && !guideSeen(which)) useGuide.getState().show(which);
    }, 450);
    return () => clearTimeout(timer);
  }, [which, enabled]);
}

/** 사용법 창: 움직이는 그림 + 한 줄 설명, 몇 번째인지 작은 불빛, 건너뛰기·다음. ←/→ 키로도 넘김 */
export function GuideModal() {
  const { t, i18n } = useTranslation();
  const open = useGuide((s) => s.open);
  const close = useGuide((s) => s.close);
  const [index, setIndex] = useState(0);
  const steps = open ? (i18n.language === 'en' ? GUIDE_STEPS_EN : GUIDE_STEPS)[open] : null;

  useEffect(() => { setIndex(0); }, [open]);
  useEffect(() => {
    if (!steps) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, steps.length - 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [steps]);

  if (!steps) return null;
  const last = index >= steps.length - 1;
  const step = steps[Math.min(index, steps.length - 1)];

  return (
    <Dialog bare label={step.title} onClose={close} testId="guide-modal">
      <GuideArt key={`${open}-${index}-${i18n.language}`} kind={step.art} />
      <div className="px-6 pb-6 pt-6 sm:px-8 sm:pb-7">
        <h2 className="text-[25px] leading-snug" data-testid="guide-title">{step.title}</h2>
        <p className="mt-2.5 min-h-[78px] text-[15px] leading-relaxed text-muted">{step.body}</p>
        <div className="mt-5 flex items-center gap-1.5 sm:gap-4">
          <div className="-ml-1.5 mr-auto flex sm:-ml-2">
            {steps.map((s, i) => (
              <button key={s.title} type="button" onClick={() => setIndex(i)} aria-label={t('guideModal.nth', { n: i + 1 })} aria-current={i === index} className="guide-dot" />
            ))}
          </div>
          {!last && <button type="button" className="btn-ghost px-2" onClick={close} data-testid="guide-skip">{t('guideModal.skip')}</button>}
          <button type="button" className="btn-main min-w-[92px] sm:min-w-[104px]" data-testid="guide-next" onClick={() => (last ? close() : setIndex(index + 1))}>
            {last ? t(`guideModal.finish.${open}`) : t('guideModal.next')}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
