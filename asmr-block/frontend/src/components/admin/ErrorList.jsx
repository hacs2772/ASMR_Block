import React, { useCallback, useEffect, useState } from 'react';
import { IoCheckmarkCircle, IoDesktop, IoPhonePortrait } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { adminApi, errorMessage } from '../../api/api';
import BlockLoader from '../brand/BlockLoader';
import { shortDateTime } from '../../lib/time';

const FILTERS = [
  { resolved: false, label: '고칠 것' },
  { resolved: true, label: '해결함' },
  { resolved: undefined, label: '전체' },
];

const KIND = { error: '오류', promise: '비동기 오류', render: '화면 멈춤', native: '앱 오류' };

/** 관리자: 웹·앱에서 저절로 들어온 오류 (같은 오류는 한 줄, 몇 번 났는지) */
function ErrorList({ onOpenCount }) {
  const [filter, setFilter] = useState(0);
  const [page, setPage] = useState(null);
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    setPage(null);
    try {
      const data = await adminApi.clientErrors(FILTERS[filter].resolved);
      setPage({ content: data.content, total: data.pageInfo?.totalElements ?? data.content.length });
      if (FILTERS[filter].resolved === false) onOpenCount?.(data.pageInfo?.totalElements ?? 0);
    } catch (e) {
      toast.error(errorMessage(e));
      setPage({ content: [], total: 0 });
    }
  }, [filter, onOpenCount]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (row) => {
    try {
      await adminApi.resolveError(row.id, !row.resolved);
      setPage((p) => ({
        content: FILTERS[filter].resolved === undefined ? p.content.map((x) => (x.id === row.id ? { ...x, resolved: !row.resolved } : x))
          : p.content.filter((x) => x.id !== row.id),
        total: FILTERS[filter].resolved === undefined ? p.total : p.total - 1,
      }));
      adminApi.clientErrors(false, 0, 1).then((d) => onOpenCount?.(d.pageInfo?.totalElements ?? 0)).catch(() => {});
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div>
      <p className="max-w-xl text-sm text-muted">
        사이트·앱에서 오류가 나면 저절로 여기 모여요. 같은 오류는 한 줄로 묶고 몇 번 났는지 세요. 고친 뒤 &ldquo;해결함&rdquo;으로 넘겨 두면, 다시 났을 때 저절로 &ldquo;고칠 것&rdquo;으로 돌아와요. 30일 동안 다시 안 나면 지워져요.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f, i) => (
          <button key={f.label} type="button" className={`chip ${filter === i ? 'chip-on' : ''}`} onClick={() => setFilter(i)}>
            {f.label}{filter === i && page ? ` ${page.total}` : ''}
          </button>
        ))}
      </div>
      <div className="mt-5 space-y-3">
        {page === null ? <BlockLoader small label="불러오는 중" /> : page.content.length === 0 ? (
          <p className="card p-8 text-center text-sm text-muted">{FILTERS[filter].resolved === false ? '고칠 오류가 없어요.' : '아직 없어요.'}</p>
        ) : page.content.map((row) => (
          <article key={row.id} className={`card p-4 ${row.resolved ? 'opacity-60' : ''}`} data-testid={`client-error-${row.id}`}>
            <button type="button" className="block w-full text-left" onClick={() => setOpen(open === row.id ? null : row.id)} aria-expanded={open === row.id}>
              <p className="break-words font-mono text-[13px] leading-relaxed text-ink">{row.message}</p>
            </button>
            {open === row.id && row.stack && (
              <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-night p-3 font-mono text-[11px] leading-relaxed text-muted">{row.stack}</pre>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span className="flex items-center gap-1">{row.client === 'app' ? <IoPhonePortrait /> : <IoDesktop />}{row.client === 'app' ? '앱' : '웹'}</span>
              <span className="font-bold text-ink" data-testid="client-error-hits">{row.hits}번</span>
              <span>{KIND[row.kind] || row.kind}</span>
              {row.page && <span>{row.page}</span>}
              {row.platform && <span>{row.platform}</span>}
              {row.appVersion && <span>버전 {row.appVersion}</span>}
              <span>{row.who ? `@${row.who}` : '로그인 안 함'}</span>
              <span className="text-faint">처음 {shortDateTime(row.firstSeenAt)} · 마지막 {shortDateTime(row.lastSeenAt)}</span>
              <button type="button" onClick={() => toggle(row)} data-testid={`client-error-resolve-${row.id}`}
                className={`ml-auto flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${row.resolved ? 'text-muted hover:text-ink' : 'bg-pink-soft text-pink-text hover:bg-pink hover:text-white'}`}>
                <IoCheckmarkCircle /> {row.resolved ? '고칠 것으로' : '해결함'}
              </button>
            </div>
            {open === row.id && row.userAgent && <p className="mt-2 break-all text-[11px] text-faint">{row.userAgent}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}

export default ErrorList;
