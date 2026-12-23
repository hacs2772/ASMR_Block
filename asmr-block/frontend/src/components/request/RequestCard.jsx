import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, requestApi } from '../../api/api';
import useGoLogin from '../../hooks/useGoLogin';
import { categoryLabel } from '../../lib/blocks';
import { ago } from '../../lib/time';
import { currentLang } from '../../locales';
import useAuthStore from '../../store/authStore';
import { ReportButton } from '../common/Report';

/**
 * 요청 한 줄: 글 · 트리거 묶음 · @쓴 사람 · "나도 N" · 답한 블록(누르면 크리에이터 페이지의 그 블록).
 * showRecord = "녹음해서 올리기"(판매 화면으로, 이 요청에 답하기)
 */
function RequestCard({ request, onChange, onDelete, showRecord = true }) {
  const { t } = useTranslation();
  const goLogin = useGoLogin();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [busy, setBusy] = useState(false);
  const r = request;

  const vote = async () => {
    if (!isAuthenticated) return goLogin();
    setBusy(true);
    try {
      const res = r.voted ? await requestApi.unvote(r.id) : await requestApi.vote(r.id);
      onChange?.({ ...r, votes: res.votes, voted: res.voted });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  const remove = async () => {
    if (!window.confirm(t('requests.confirmDelete'))) return;
    try {
      const res = await requestApi.remove(r.id);
      toast.success(res.data?.message);
      onDelete?.(r.id);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const about = [r.category && categoryLabel(r.category), r.authorNickname && `@${r.authorNickname}`, ago(r.at, Date.now(), currentLang())].filter(Boolean);
  return (
    <article className="flex items-start gap-4 py-5 sm:gap-8" data-testid={`request-${r.id}`}>
      <div className="min-w-0 flex-1">
        <p className="break-words text-[18px] leading-snug">{r.text}</p>
        <p className="mt-1.5 text-[14px] text-faint">{about.join(' · ')}</p>
        {r.answers?.length > 0 && (
          <ul className="mt-3 space-y-1" data-testid={`request-answers-${r.id}`}>
            {r.answers.map((a) => (
              <li key={a.blockId} className="text-[15px]">
                <Link to={`/creator/${a.uploaderId}?block=${a.blockId}`} className="group inline-flex min-h-[32px] flex-wrap items-center gap-x-2">
                  <span className="lit-dot" aria-hidden="true" />
                  <span className="text-lamp-text underline decoration-lamp-text/40 underline-offset-4 group-hover:decoration-current">{a.title}</span>
                  <span className="text-muted">{t('requests.answeredBy', { nickname: a.uploaderNickname ?? '' })}</span>
                </Link>
              </li>
            ))}
            {r.answerCount > r.answers.length && <li className="text-[14px] text-faint">{t('requests.moreAnswers', { count: r.answerCount - r.answers.length })}</li>}
          </ul>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-6">
          {showRecord && <Link to={`/sell?request=${r.id}`} className="btn-text" data-testid={`request-record-${r.id}`}><span>{t('requests.record')}</span></Link>}
          {r.mine
            ? <button type="button" onClick={remove} className="min-h-[44px] text-[14px] text-faint hover:text-danger" data-testid={`request-delete-${r.id}`}>{t('requests.delete')}</button>
            : <ReportButton target={{ type: 'REQUEST', id: r.id, title: r.text }} owner={r.authorId ? { id: r.authorId, nickname: r.authorNickname } : null} testId={`report-request-${r.id}`} />}
        </div>
      </div>
      <button type="button" onClick={vote} disabled={busy} aria-pressed={r.voted} data-testid={`request-vote-${r.id}`}
        aria-label={r.voted ? t('requests.unvote') : t('requests.vote')} className={`chip shrink-0 ${r.voted ? 'chip-on' : ''}`}>
        {t('requests.metoo', { count: r.votes })}
      </button>
    </article>
  );
}

export default RequestCard;
