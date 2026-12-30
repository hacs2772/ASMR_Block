import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { GUIDE_KEYS, GUIDE_STEPS, guideSeen, markGuideSeen } from '../../lib/guide';
import { GUIDE_STEPS_EN } from '../../lib/guide.en';
import Dialog from '../common/Dialog';
import GuideArt from './GuideArt';

/** 지금 열린 사용법 안내 (welcome · editor · full). 어디서든 useGuide.getState().show('full')로 다시 보기 */
export const useGuide = create((set, get) => ({
  open: null,
  /** 그림에 쓰는 사진을 미리 받는 중 (다 받으면 저절로 열림) */
  preparing: null,
  prepare: (which) => set({ preparing: which }),
  show: (which) => set({ open: which, preparing: null }),
  close: () => {
    const which = get().open;
    // full에는 처음 안내와 고치는 법이 다 들어 있어서 둘 다 본 것으로
    (which === 'full' ? ['welcome', 'editor'] : [which]).filter((k) => GUIDE_KEYS[k]).forEach(markGuideSeen);
    set({ open: null });
  },
}));

/**
 * 처음이면(아직 안 봤으면) 저절로 열기. 다른 화면으로 가 버리면 그만둠.
 * 첫 화면은 가리지 않고 첫 버튼을 누른 다음 화면에서: 블록 상점 = welcome, 조합 만들기 = firstEditorGuide()
 */
export function useFirstRunGuide(which, enabled = true) {
  useEffect(() => {
    if (!enabled || guideSeen(which)) return undefined;
    // 화면이 먼저 보이고 나서 살짝 늦게
    const timer = setTimeout(() => {
      if (useGuide.getState().open === null && !guideSeen(which)) useGuide.getState().prepare(which);
    }, 450);
    return () => {
      clearTimeout(timer);
      if (useGuide.getState().preparing === which) useGuide.getState().prepare(null);
    };
  }, [which, enabled]);
}

/** 조합 만들기를 처음 열었을 때: 처음 안내를 아직 안 봤으면 처음부터 다, 봤으면 끌기·고치기만 */
export const firstEditorGuide = () => (guideSeen('welcome') || guideSeen('editor') ? 'editor' : 'full');

/** 인터넷이 아주 느려도 이만큼만 기다림 */
const WAIT_MS = 6000;

/** 요소들이 쓰는 그림 주소 (img + CSS 배경) */
function imageUrls(root) {
  const urls = new Set();
  root.querySelectorAll('*').forEach((el) => {
    if (el.tagName === 'IMG') urls.add(el.currentSrc || el.src);
    [null, '::before', '::after'].forEach((part) => {
      const { backgroundImage } = window.getComputedStyle(el, part);
      Array.from((backgroundImage || '').matchAll(/url\("?([^")]+)"?\)/g)).forEach((m) => urls.add(m[1]));
    });
  });
  urls.delete('');
  return [...urls];
}

/** 안내 그림을 화면 밖에 한 번 그려 보고, 거기 쓰인 사진을 다 받으면 안내를 엶 (안 그러면 블록이 까만 네모로 보임) */
function GuidePrepare({ which }) {
  const ref = useRef(null);
  useEffect(() => {
    let live = true;
    const load = (url) => { const image = new Image(); image.src = url; return image.decode().catch(() => {}); };
    const late = new Promise((done) => { setTimeout(done, WAIT_MS); });
    Promise.race([Promise.all(imageUrls(ref.current).map(load)), late])
      .then(() => { if (live) useGuide.getState().show(which); });
    return () => { live = false; };
  }, [which]);
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none invisible fixed right-full top-0 w-[360px]">
      {GUIDE_STEPS[which].map((s) => <GuideArt key={s.art} kind={s.art} />)}
    </div>
  );
}

/** 사용법 창: 움직이는 그림 + 한 줄 설명, 몇 번째인지 작은 불빛, 건너뛰기·다음. ←/→ 키로도 넘김 */
export function GuideModal() {
  const { t, i18n } = useTranslation();
  const open = useGuide((s) => s.open);
  const close = useGuide((s) => s.close);
  const preparing = useGuide((s) => s.preparing);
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

  if (!steps) return preparing ? <GuidePrepare which={preparing} /> : null;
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
