import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { IoChatbubbleOutline } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { errorMessage, feedbackApi } from '../../api/api';
import { usePreviewStore } from '../../hooks/usePreview';
import { usePlayerBar } from './NowBar';
import Dialog from './Dialog';

/** 의견 보내기 창 (어디서든 useFeedback.getState().open()으로 열기) */
export const useFeedback = create((set) => ({
  isOpen: false,
  /** 떠 있는 의견 버튼이 가리면 안 되는 줄 중 지금 보이는 것 (useNoFabOver) */
  covers: [],
  cover: (name, on) => set((s) => ({ covers: on ? [...s.covers.filter((n) => n !== name), name] : s.covers.filter((n) => n !== name) })),
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));

export function FeedbackModal() {
  const { t } = useTranslation();
  const { isOpen, close } = useFeedback();
  const location = useLocation();
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [sending, setSending] = useState(false);

  if (!isOpen) return null;

  const send = async (e) => {
    e.preventDefault();
    if (message.trim().length < 2) return toast.error(t('feedback.tooShort'));
    setSending(true);
    try {
      const res = await feedbackApi.send({ message: message.trim(), contact: contact.trim() || null, page: location.pathname });
      toast.success(t('feedback.thanks'));
      setMessage('');
      setContact('');
      close();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
    return undefined;
  };

  return (
    <Dialog as="form" onSubmit={send} onClose={close} title={t('feedback.title')} lead={t('feedback.lead')} testId="feedback-modal">
      <textarea className="input mt-6 min-h-[130px]" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)}
        placeholder={t('feedback.placeholder')} autoFocus data-testid="feedback-message" />
      <input className="input mt-3" maxLength={100} value={contact} onChange={(e) => setContact(e.target.value)}
        placeholder={t('feedback.contact')} data-testid="feedback-contact" />
      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="text-[14px] text-faint">{t('feedback.pageNote')}</p>
        <button type="submit" className="btn-main shrink-0" disabled={sending} data-testid="feedback-send">{sending ? t('common.sending') : t('common.send')}</button>
      </div>
    </Dialog>
  );
}

/** 이 줄이 보이는 동안은 떠 있는 의견 버튼을 숨김: 휴대폰에서 바닥글의 "English"와 홈 화면에 추가 띠의 닫기를 가렸음 */
export function useNoFabOver(name, on = true) {
  const ref = useRef(null);
  useEffect(() => {
    if (!on || !ref.current || typeof IntersectionObserver === 'undefined') return undefined;
    const { cover } = useFeedback.getState();
    const watch = new IntersectionObserver((rows) => cover(name, rows[rows.length - 1].isIntersecting));
    watch.observe(ref.current);
    return () => { watch.disconnect(); cover(name, false); };
  }, [name, on]);
  return ref;
}

/** 화면 오른쪽 아래 작은 "의견" 버튼 (본문 옆에 빈자리가 있는 넓은 PC만. 좁으면 글과 버튼을 가려서 없음: 메뉴·바닥글의 "의견 보내기"로. 편집기·관리자 화면, 소리를 듣는 동안, 가리면 안 되는 줄이 보일 때는 숨김) */
export function FeedbackFab() {
  const { t } = useTranslation();
  const open = useFeedback((s) => s.open);
  const covered = useFeedback((s) => s.covers.length > 0);
  const playing = usePreviewStore((s) => !!s.now);
  const { pathname } = useLocation();
  const player = usePlayerBar();
  if (playing || player || covered || pathname.startsWith('/create') || pathname.startsWith('/admin')) return null;
  return (
    <button type="button" onClick={open} data-testid="feedback-fab" aria-label={t('feedback.title')} title={t('feedback.title')}
      style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      className="fixed right-4 z-40 hidden h-12 w-12 items-center justify-center rounded-[13px] bg-card-active/95 text-ink/80 shadow-[0_0_0_1px_rgba(245,240,231,.14),0_10px_30px_rgba(0,0,0,.45)] transition hover:text-ink min-[1440px]:right-6 min-[1440px]:flex">
      <IoChatbubbleOutline size={20} />
    </button>
  );
}
