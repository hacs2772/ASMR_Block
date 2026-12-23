import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { adminApi, errorMessage } from '../../api/api';
import { REPORT_REASONS } from '../common/Report';
import { AdminFilter, AdminHead, AdminList } from './AdminRow';
import { shortDateTime } from '../../lib/time';
import { useTranslation } from 'react-i18next';

const FILTERS = [
  { status: 'OPEN', label: '새 신고', testId: 'report-filter-OPEN' },
  { status: 'HIDDEN', label: '숨긴 것', testId: 'report-filter-HIDDEN' },
  { status: 'DISMISSED', label: '문제없음', testId: 'report-filter-DISMISSED' },
];

const TYPES = { BLOCK: '블록', PLAYLIST: '조합', USER: '사람', REQUEST: '요청' };

/** 지금 상태를 쉬운 말로 */
const STATE_LABEL = {
  APPROVED: '상점에 보임', PENDING: '승인 대기', REJECTED: '내려감',
  PUBLIC: '공개 중', PRIVATE: '비공개', HIDDEN: '숨김',
  ACTIVE: '업로드 가능', BANNED: '업로드 막힘',
};

/** 관리자: 신고 (대상별로 묶어서). 들어 보고 숨기기 / 문제없음, 숨긴 것은 되돌리기 */
function ReportList({ onOpenCount }) {
  const [filter, setFilter] = useState(0);
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(null);
  const status = FILTERS[filter].status;

  const load = useCallback(async () => {
    setItems(null);
    try {
      const data = await adminApi.reports(status);
      setItems(data);
      if (status === 'OPEN') onOpenCount?.(data.length);
    } catch (e) {
      toast.error(errorMessage(e));
      setItems([]);
    }
  }, [status, onOpenCount]);
  useEffect(() => { load(); }, [load]);

  const resolve = async (item, action, extra = {}) => {
    const key = `${item.targetType}-${item.targetId}`;
    setBusy(key);
    try {
      const res = await adminApi.resolveReport({ targetType: item.targetType, targetId: item.targetId, action, ...extra });
      toast.success(res.message || '처리했어요.');
      setItems((list) => list.filter((x) => `${x.targetType}-${x.targetId}` !== key));
      if (status === 'OPEN') onOpenCount?.((items?.length ?? 1) - 1);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <AdminHead>
        사이트·앱의 &ldquo;신고&rdquo;로 들어온 블록·조합·사람이에요. 들어 보고 &ldquo;숨기기&rdquo;를 누르면 바로 내려가요
        (블록 = 상점에서 빠지고 판매자에게 이유가 보임, 조합 = 공개 목록·공유 링크에서 빠짐, 사람 = 블록 올리기 막힘). 이미 담은 사람은 그대로 들어요.
      </AdminHead>
      <AdminFilter options={FILTERS} value={filter} onChange={setFilter} count={items?.length} />
      <AdminList items={items} empty={status === 'OPEN' ? '새 신고가 없어요.' : '아직 없어요.'}>
        {(item) => (
          <ReportCard key={`${item.targetType}-${item.targetId}`} item={item} status={status}
            busy={busy === `${item.targetType}-${item.targetId}`} onResolve={resolve} />
        )}
      </AdminList>
    </div>
  );
}

function ReportCard({ item, status, busy, onResolve }) {
  const { t } = useTranslation();
  const [ban, setBan] = useState(false);
  const [note, setNote] = useState('');
  const reasons = REPORT_REASONS.filter((r) => item.reasons?.[r.key] > 0);
  return (
    <article className="py-6" data-testid={`report-${item.targetType}-${item.targetId}`}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="min-w-0 flex-1 truncate text-[17px] font-medium">
          {item.targetType === 'PLAYLIST'
            ? <Link to={`/listen/${item.targetId}`} className="hover:text-lamp-text" target="_blank" rel="noreferrer">{item.title ?? `#${item.targetId}`}</Link>
            : item.targetType === 'USER' ? `@${item.title ?? item.targetId}` : (item.title ?? `#${item.targetId}`)}
        </p>
        <span className="text-[15px] text-muted">{TYPES[item.targetType]} · {STATE_LABEL[item.state] ?? item.state}</span>
      </div>
      <p className="mt-1.5 text-[15px] text-muted">
        <span className="text-ink">신고 {item.count}건</span>
        {reasons.map((r) => <span key={r.key}> · {t(`report.short.${r.key}`)} {item.reasons[r.key]}</span>)}
        {item.targetType !== 'USER' && item.ownerNickname && <span> · 올린 사람 @{item.ownerNickname}</span>}
        <span className="text-faint"> · {shortDateTime(item.lastAt)}</span>
      </p>
      {item.details && <p className="mt-4 max-w-[46em] whitespace-pre-wrap break-words border-l border-line-strong pl-4 text-[15px] leading-relaxed">{item.details}</p>}
      {item.mediaUrl && <Listen url={item.mediaUrl} />}

      {status === 'OPEN' && (
        <div className="mt-4">
          {item.targetType === 'BLOCK' && (
            <input className="input max-w-[560px]" maxLength={150} value={note} onChange={(e) => setNote(e.target.value)}
              aria-label="숨길 때 판매자에게 보일 이유" placeholder="숨길 때 판매자에게 보일 이유 (선택)" data-testid="report-note" />
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-main btn-sm" disabled={busy} data-testid="report-hide"
              onClick={() => onResolve(item, 'HIDE', { banOwner: ban, note: note.trim() || null })}>
              {item.targetType === 'USER' ? '업로드 막기' : '숨기기'}
            </button>
            <button type="button" className="btn-line btn-sm" disabled={busy} onClick={() => onResolve(item, 'DISMISS')} data-testid="report-dismiss">
              문제없음
            </button>
            {item.targetType !== 'USER' && item.ownerId && (
              <label className="ml-2 flex cursor-pointer items-center gap-3 text-[15px] text-muted">
                <input type="checkbox" checked={ban} onChange={(e) => setBan(e.target.checked)} className="check" data-testid="report-ban" />
                올린 사람 업로드도 막기
              </label>
            )}
          </div>
        </div>
      )}
      {status === 'HIDDEN' && (
        <button type="button" className="btn-line btn-sm mt-4" disabled={busy} onClick={() => onResolve(item, 'RESTORE')} data-testid="report-restore">
          되돌리기
        </button>
      )}
    </article>
  );
}

/** 신고된 블록 바로 들어 보기 */
function Listen({ url }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {}); else el.pause();
  };
  return (
    <div className="mt-2">
      <button type="button" onClick={toggle} className="btn-text" data-testid="report-listen">
        {playing && <i className="lit-dot" aria-hidden="true" />}<span>{playing ? '멈춤' : '들어 보기'}</span>
      </button>
      <audio ref={ref} src={url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    </div>
  );
}

export default ReportList;
