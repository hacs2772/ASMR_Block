import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { adminApi, errorMessage } from '../../api/api';
import { shortDateTime } from '../../lib/time';
import { AdminFilter, AdminHead, AdminList } from './AdminRow';

const FILTERS = [
  { done: false, label: '새 의견' },
  { done: true, label: '확인함' },
  { done: undefined, label: '전체' },
];

/** 관리자: 의견 보내기로 받은 글 (베타 반응) */
function FeedbackList({ onNewCount }) {
  const [filter, setFilter] = useState(0);
  const [page, setPage] = useState(null);

  const load = useCallback(async () => {
    setPage(null);
    try {
      const data = await adminApi.feedback(FILTERS[filter].done);
      setPage({ content: data.content, total: data.pageInfo?.totalElements ?? data.content.length });
      if (FILTERS[filter].done === false) onNewCount?.(data.pageInfo?.totalElements ?? 0);
    } catch (e) {
      toast.error(errorMessage(e));
      setPage({ content: [], total: 0 });
    }
  }, [filter, onNewCount]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (f) => {
    try {
      await adminApi.markFeedback(f.id, !f.done);
      setPage((p) => ({
        content: FILTERS[filter].done === undefined ? p.content.map((x) => (x.id === f.id ? { ...x, done: !f.done } : x))
          : p.content.filter((x) => x.id !== f.id),
        total: FILTERS[filter].done === undefined ? p.total : p.total - 1,
      }));
      adminApi.feedback(false, 0, 1).then((d) => onNewCount?.(d.pageInfo?.totalElements ?? 0)).catch(() => {});
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div>
      <AdminHead>사이트·앱의 &ldquo;의견 보내기&rdquo;로 들어온 글이에요. 읽고 나면 &ldquo;확인함&rdquo;으로 넘겨 두세요.</AdminHead>
      <AdminFilter options={FILTERS} value={filter} onChange={setFilter} count={page?.total} />
      <AdminList items={page && page.content} empty={FILTERS[filter].done === false ? '새 의견이 없어요.' : '아직 없어요.'}>
        {(f) => (
          <article key={f.id} className={`py-6 ${f.done ? 'opacity-60' : ''}`} data-testid={`feedback-${f.id}`}>
            <p className="max-w-[46em] whitespace-pre-wrap break-words leading-relaxed">{f.message}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted">
              <span>{f.client === 'app' ? '앱' : '웹'}</span>
              <span>{f.who ? `@${f.who}${f.beta ? ' (베타 손님)' : ''}` : '로그인 안 함'}</span>
              {f.page && <span>{f.page}</span>}
              {f.contact && <span className="text-ink">답장: {f.contact}</span>}
              <span className="text-faint">{shortDateTime(f.createdAt)}</span>
              <button type="button" onClick={() => toggle(f)} data-testid={`feedback-done-${f.id}`} className="btn-text ml-auto">
                <span>{f.done ? '새 의견으로' : '확인함'}</span>
              </button>
            </div>
          </article>
        )}
      </AdminList>
    </div>
  );
}

export default FeedbackList;
