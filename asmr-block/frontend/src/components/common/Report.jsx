import React, { useEffect, useState } from 'react';
import { IoFlagOutline } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { errorMessage, hiddenApi, reportApi } from '../../api/api';
import useAuthStore from '../../store/authStore';
import useHiddenStore from '../../store/hiddenStore';
import Dialog from './Dialog';

export const REPORT_REASONS = [
  { key: 'COPYRIGHT' }, { key: 'OFFENSIVE' }, { key: 'SPAM' }, { key: 'OTHER' },
];

/**
 * 신고 창 (어디서든 useReport.getState().open(...)으로 열기).
 * target = { type, id, title }, owner = { id, nickname } 이면 "올린 사람" 신고도 고를 수 있음.
 * 로그인한 사람이 신고하면 보낸 뒤 "이 크리에이터도 숨길까요?" (V20 크리에이터 숨기기)
 */
export const useReport = create((set) => ({
  target: null,
  owner: null,
  open: (target, owner = null) => set({ target, owner }),
  close: () => set({ target: null, owner: null }),
}));

export function ReportModal() {
  const { t } = useTranslation();
  const { target, owner, close } = useReport();
  const [about, setAbout] = useState('target');
  const [reason, setReason] = useState(null);
  const [detail, setDetail] = useState('');
  const [sending, setSending] = useState(false);
  const [askHide, setAskHide] = useState(false);
  const me = useAuthStore((s) => s.user);
  const addHidden = useHiddenStore((s) => s.add);

  useEffect(() => {
    if (!target) return undefined;
    setAskHide(false);
    setAbout('target');
    setReason(null);
    setDetail('');
    return undefined;
  }, [target]);
  if (!target) return null;

  const send = async (e) => {
    e.preventDefault();
    if (!reason) return toast.error(t('report.pickReason'));
    const who = about === 'owner' && owner ? { targetType: 'USER', targetId: owner.id } : { targetType: target.type, targetId: target.id };
    setSending(true);
    try {
      await reportApi.send({ ...who, reason, detail: detail.trim() || null });
      // 로그인한 사람이 남의 것을 신고했으면 "이 크리에이터도 숨길까요?" (스토어 심사: 사용자 차단)
      if (owner && me && owner.id !== me.id) {
        setAskHide(true);
      } else {
        toast.success(t('report.received'));
        close();
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
    return undefined;
  };

  const hideOwner = async () => {
    try {
      await hiddenApi.hide(owner.id);
      addHidden(owner.id);
      toast.success(t('hide.done'));
      close();
    } catch (err) {
      toast.error(errorMessage(err, t('hide.failed')));
    }
  };

  if (askHide) {
    return (
      <Dialog title={t('hide.reported')} onClose={close} testId="report-done"
        lead={t('hide.askAfterReport', { nickname: `\u2060${owner.nickname}` })}>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" className="btn-main" onClick={hideOwner} data-testid="report-hide-owner">{t('hide.hideOwner', { nickname: owner.nickname })}</button>
          <button type="button" className="btn-text" onClick={close} data-testid="report-done-close"><span>{t('common.close')}</span></button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog as="form" onSubmit={send} onClose={close} testId="report-modal" title={t('report.title')}
      over={<span className="block truncate">{t(`report.typeCap.${target.type}`)} &lsquo;{target.title}&rsquo;</span>}>
      {owner && (
        <div className="mt-4 flex flex-wrap gap-x-7" role="radiogroup" aria-label={t('report.what')}>
          <button type="button" role="radio" aria-checked={about === 'target'} onClick={() => setAbout('target')}
            className={`tab ${about === 'target' ? 'tab-on' : ''}`}>{t('report.thisTarget', { type: t(`report.type.${target.type}`) })}</button>
          <button type="button" role="radio" aria-checked={about === 'owner'} onClick={() => setAbout('owner')}
            className={`tab ${about === 'owner' ? 'tab-on' : ''}`} data-testid="report-owner">{t('report.owner', { nickname: owner.nickname })}</button>
        </div>
      )}

      <div className="rows mt-4" role="radiogroup" aria-label={t('report.reasons')}>
        {REPORT_REASONS.map((r) => (
          <button key={r.key} type="button" role="radio" aria-checked={reason === r.key} onClick={() => setReason(r.key)}
            data-testid={`report-reason-${r.key}`} className="pick">{t(`report.reason.${r.key}`)}</button>
        ))}
      </div>
      <textarea className="input mt-5 min-h-[88px]" maxLength={500} value={detail} onChange={(e) => setDetail(e.target.value)}
        placeholder={t('report.detail')} data-testid="report-detail" />
      <div className="mt-5 flex items-center justify-between gap-4">
        <p className="text-[14px] text-faint">{t('report.anonymous')}</p>
        <button type="submit" className="btn-main shrink-0" disabled={sending} data-testid="report-send">{sending ? t('common.sending') : t('report.title')}</button>
      </div>
    </Dialog>
  );
}

/** 작은 "신고" 버튼 */
export function ReportButton({ target, owner, className = '', label, testId }) {
  const { t } = useTranslation();
  const open = useReport((s) => s.open);
  const text = label === undefined ? t('report.button') : label;
  return (
    <button type="button" onClick={() => open(target, owner)} aria-label={text ? undefined : t('report.reportThis', { title: target.title })} data-testid={testId}
      className={`inline-flex items-center gap-1.5 text-[14px] text-faint transition-colors hover:text-ink ${className}`}>
      <IoFlagOutline size={15} aria-hidden="true" />{text && <span><span className="sr-only">{target.title}</span> {text}</span>}
    </button>
  );
}
