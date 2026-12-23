import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { adminApi, errorMessage } from '../../api/api';
import { formatDuration, noteOf, talkLabel } from '../../lib/blocks';
import GlassBlock from '../brand/GlassBlock';
import { useVideoModal } from '../block/VideoModal';
import { serverTime } from '../../lib/time';
import { AdminFilter, AdminList } from './AdminRow';

const TABS = [
  { status: 'PENDING', label: '승인 대기', testId: 'review-tab-PENDING' },
  { status: 'APPROVED', label: '승인됨', testId: 'review-tab-APPROVED' },
  { status: 'REJECTED', label: '돌려보냄', testId: 'review-tab-REJECTED' },
];
/** 돌려보낼 때 자주 쓰는 이유 (눌러서 바로 넣기) */
const QUICK_REASONS = ['소리가 너무 작거나 커요', '음악·남의 소리가 섞였어요', '잡음이 많아요', '제목·설명이 소리와 달라요', '트리거 종류를 다시 골라 주세요'];

/** 블록 승인: 판매자가 올린 블록을 듣고·보고 승인하거나 이유와 함께 돌려보내기 */
function BlockReview({ onPendingCount }) {
  const [tab, setTab] = useState(0);
  const { status } = TABS[tab];
  const [page, setPage] = useState(null);

  const load = useCallback(async () => {
    setPage(null);
    try {
      const data = await adminApi.blocks(status);
      const total = data.pageInfo?.totalElements ?? data.content.length;
      setPage({ content: data.content, total });
      if (status === 'PENDING') onPendingCount?.(total);
    } catch (e) {
      toast.error(errorMessage(e));
      setPage({ content: [], total: 0 });
    }
  }, [status, onPendingCount]);
  useEffect(() => { load(); }, [load]);

  const done = (id, message) => {
    toast.success(message);
    setPage((p) => ({ content: p.content.filter((b) => b.id !== id), total: p.total - 1 }));
    adminApi.blocks('PENDING', 0, 1).then((d) => onPendingCount?.(d.pageInfo?.totalElements ?? 0)).catch(() => {});
  };

  return (
    <div className="-mt-6">
      <AdminFilter options={TABS} value={tab} onChange={setTab} count={page?.total} />
      <AdminList items={page && page.content}
        empty={status === 'PENDING' ? '승인을 기다리는 블록이 없어요. 판매자가 올리면 여기에 보여요.' : '아직 없어요.'}>
        {(b) => <ReviewCard key={b.id} block={b} status={status} onDone={done} />}
      </AdminList>
    </div>
  );
}

function ReviewCard({ block, status, onDone }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [price, setPrice] = useState(block.price);
  const [busy, setBusy] = useState(false);
  const openVideo = useVideoModal((s) => s.open);

  const act = async (next) => {
    setBusy(true);
    try {
      await adminApi.setStatus(block.id, next, next === 'REJECTED' ? note.trim() : undefined);
      onDone(block.id, next === 'APPROVED' ? `"${block.title}" 승인했어요. 이제 상점에 보여요.` : `"${block.title}" 돌려보냈어요.`);
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  };
  const savePrice = async () => {
    try {
      await adminApi.setPrice(block.id, Number(price) || 0);
      toast.success('가격을 바꿨어요.');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const meta = [
    block.category?.parentName ? `${block.category.parentName} › ${block.category.name}` : block.category?.name,
    talkLabel(block.talkType),
    formatDuration(block.duration),
    block.recordedPlace,
    serverTime(block.createdAt)?.toLocaleDateString('ko-KR'),
  ].filter(Boolean).join(' · ');

  return (
    <article className="py-8" data-testid={`review-${block.id}`}>
      <div className="flex flex-col gap-x-9 gap-y-5 sm:flex-row">
        <GlassBlock category={block.category} cover={block.design?.coverUrl} n={3} u={48} on={0.75} className="ml-4 mt-10 shrink-0 sm:mb-2" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[19px] font-medium leading-snug">{block.title}</h3>
          <p className="mt-1 text-[15px] text-muted">@{block.uploader?.nickname} · {meta}</p>
          {noteOf(block.description) && <p className="mt-3 max-w-[46em] text-[15px] leading-relaxed">{noteOf(block.description)}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* 관리자는 유료 블록도 전체를 들어 봄 */}
            <audio controls preload="none" src={block.fileUrl || block.previewUrl} className="h-10 w-full max-w-sm" />
            {block.design?.videoUrl && (
              <button type="button" className="btn-text" onClick={() => openVideo(block)}><span>영상 보기</span></button>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {status !== 'APPROVED' && (
              <button type="button" className="btn-main btn-sm" onClick={() => act('APPROVED')} disabled={busy} data-testid={`approve-${block.id}`}>승인</button>
            )}
            {status !== 'REJECTED' && (
              <button type="button" className="btn-line btn-sm" onClick={() => setRejecting((v) => !v)} disabled={busy} aria-expanded={rejecting} data-testid={`reject-${block.id}`}>
                돌려보내기
              </button>
            )}
            <label className="ml-2 flex items-center gap-3 text-[15px] text-muted">
              가격
              <span className="line-input line-sm">
                <input type="number" min={0} max={10000} value={price} onChange={(e) => setPrice(e.target.value)}
                  className="w-16 text-right" aria-label="가격(코인)" />
              </span>
              코인{Number(price) === 0 ? ' (무료)' : ''}
            </label>
            {Number(price) !== block.price && <button type="button" className="btn-text" onClick={savePrice}><span>가격 저장</span></button>}
          </div>

          {rejecting && (
            <div className="mt-6 max-w-[620px]">
              <p className="font-medium">돌려보내는 이유</p>
              <p className="mt-0.5 text-[15px] text-muted">판매자의 &ldquo;내가 올린 블록&rdquo;에 보여요.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK_REASONS.map((r) => (
                  <button key={r} type="button" className={`chip ${note === r ? 'chip-on' : ''}`} onClick={() => setNote(r)}>{r}</button>
                ))}
              </div>
              <textarea className="input mt-3 min-h-[84px]" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} aria-label="돌려보내는 이유"
                placeholder="예: 소리가 너무 작아요. 볼륨을 키워서 다시 올려 주세요." data-testid={`reject-note-${block.id}`} />
              <div className="mt-3 flex gap-3">
                <button type="button" className="btn-line btn-sm text-danger" onClick={() => act('REJECTED')} disabled={busy} data-testid={`reject-send-${block.id}`}>
                  이유와 함께 돌려보내기
                </button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setRejecting(false)}>취소</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default BlockReview;
