import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IoCloudUpload, IoHandLeft, IoHandLeftOutline, IoTrashOutline } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, requestApi } from '../../api/api';
import { categoryLabel } from '../../lib/blocks';
import { ago } from '../../lib/time';
import { currentLang } from '../../locales';
import useAuthStore from '../../store/authStore';
import { ReportButton } from '../common/Report';

/**
 * 요청 한 장: 글 · 트리거 묶음 · @쓴 사람 · "나도 N" · 답한 블록(누르면 크리에이터 페이지의 그 블록).
 * showRecord = "녹음해서 올리기"(판매 화면으로, 이 요청에 답하기)
 */
function RequestCard({ request, onChange, onDelete, showRecord = true }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [busy, setBusy] = useState(false);
  const r = request;

  const vote = async () => {
    if (!isAuthenticated) return navigate('/login');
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

  return (
    <article className="card p-4" data-testid={`request-${r.id}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="break-words text-[15px] font-bold leading-snug">{r.text}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-faint">
            {r.category && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-muted">
                <span className="h-2 w-2 rounded-[2px]" style={{ background: r.category.color }} />{categoryLabel(r.category)}
              </span>
            )}
            {r.authorNickname && <span className="truncate">@{r.authorNickname}</span>}
            <span className="whitespace-nowrap">{ago(r.at, Date.now(), currentLang())}</span>
          </p>
        </div>
        <button type="button" onClick={vote} disabled={busy} aria-pressed={r.voted} data-testid={`request-vote-${r.id}`}
          aria-label={r.voted ? t('requests.unvote') : t('requests.vote')}
          className={`chip shrink-0 gap-1.5 ${r.voted ? 'chip-on' : ''}`}>
          {r.voted ? <IoHandLeft size={14} /> : <IoHandLeftOutline size={14} />} {t('requests.metoo', { count: r.votes })}
        </button>
      </div>

      {r.answers?.length > 0 && (
        <ul className="mt-3 space-y-1.5 rounded-xl bg-night p-3" data-testid={`request-answers-${r.id}`}>
          {r.answers.map((a) => (
            <li key={a.blockId} className="text-sm">
              <Link to={`/creator/${a.uploaderId}?block=${a.blockId}`} className="hover:text-pink-text">
                <span className="text-muted">{t('requests.answeredBy', { nickname: a.uploaderNickname ?? '' })}</span>{' '}
                <span className="font-bold">&lsquo;{a.title}&rsquo;</span>
              </Link>
            </li>
          ))}
          {r.answerCount > r.answers.length && <li className="text-xs text-faint">{t('requests.moreAnswers', { count: r.answerCount - r.answers.length })}</li>}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {showRecord && (
          <Link to={`/sell?request=${r.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-pink-text hover:underline" data-testid={`request-record-${r.id}`}>
            <IoCloudUpload size={13} /> {t('requests.record')}
          </Link>
        )}
        <span className="flex-1" />
        {r.mine ? (
          <button type="button" onClick={remove} className="inline-flex items-center gap-1 text-xs font-semibold text-faint hover:text-danger" data-testid={`request-delete-${r.id}`}>
            <IoTrashOutline size={13} /> {t('requests.delete')}
          </button>
        ) : (
          <ReportButton target={{ type: 'REQUEST', id: r.id, title: r.text }}
            owner={r.authorId ? { id: r.authorId, nickname: r.authorNickname } : null} testId={`report-request-${r.id}`} />
        )}
      </div>
    </article>
  );
}

export default RequestCard;
