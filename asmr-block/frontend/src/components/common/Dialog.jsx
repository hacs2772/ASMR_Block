import React, { useEffect, useId, useRef } from 'react';
import { IoCloseOutline } from 'react-icons/io5';
import { useTranslation } from 'react-i18next';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), video[controls], [tabindex="0"]';

/**
 * 창 하나 (신고·사기·의견·저장·안내…). 어두운 바탕 위의 판, 휴대폰에서는 아래쪽에 붙음.
 * Esc·바깥 누르기·오른쪽 위 ×로 닫힘. 열리면 초점이 창 안으로 들어와 Tab으로 못 나가고, 닫히면 누르던 버튼으로 돌아감.
 * 열려 있는 동안 뒤 화면은 움직이지 않음. as="form"이면 판이 폼(onSubmit), bare = 안쪽 여백·제목 없이(영상)
 */
function Dialog({ as: Tag = 'div', title, over, lead, label, onClose, wide = false, bare = false, center = false, children, testId, ...rest }) {
  const { t } = useTranslation();
  const titleId = useId();
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const from = document.activeElement;
    if (!box.current.contains(from)) box.current.focus({ preventScroll: true }); // 화면보다 긴 창도 맨 위 제목부터 보이게
    const root = document.documentElement;
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = 'hidden';
    if (bar > 0) root.style.paddingRight = `${bar}px`;
    const onKey = (e) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab' || !box.current) return;
      const items = [...box.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || !box.current.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      root.style.overflow = '';
      root.style.paddingRight = '';
      from?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div className={`dialog-back ${center ? 'items-center' : 'items-end sm:items-center'}`} onClick={onClose} role="presentation">
      <Tag ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} aria-label={title ? undefined : label}
        onClick={(e) => e.stopPropagation()} data-testid={testId} {...rest}
        className={`dialog card ${wide ? 'max-w-2xl' : 'max-w-md'} ${bare ? 'overflow-hidden' : 'p-6 sm:p-8'}`}>
        <button type="button" className={`dialog-close ${bare ? 'dialog-close-bare' : ''}`} onClick={onClose} aria-label={t('common.close')}><IoCloseOutline size={26} /></button>
        {over && <p className="pr-10 text-[15px] text-muted">{over}</p>}
        {title && <h2 id={titleId} className="pr-10 text-[26px] leading-snug">{title}</h2>}
        {lead && <p className="mt-2.5 text-muted">{lead}</p>}
        {children}
      </Tag>
    </div>
  );
}

export default Dialog;
