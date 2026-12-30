import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { categoryLabel, formatLength, talkLabel } from '../../lib/blocks';
import { uploadLine } from '../../lib/creatorStats';
import { studsOf } from '../../lib/glass';
import { usePreviewStore } from '../../hooks/usePreview';
import useAuthStore from '../../store/authStore';
import BlockLoader from '../brand/BlockLoader';
import GlassBlock from '../brand/GlassBlock';
import EarningsCard from '../coin/EarningsCard';
import CreatorStats from './CreatorStats';
import EditUpload from './EditUpload';
import { PRICE_STEPS } from './UploadForm';

const TONE = { PENDING: 'text-warn', APPROVED: 'text-ink', REJECTED: 'text-danger' };

/** 내가 올린 블록: 통계 · 판매 수익 · 블록마다 상태와 숫자, 고치기. 판매 중인 블록에만 불이 켜져 있음 */
function MyUploads({ mine, setMine, maxPrice }) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const playingId = usePreviewStore((s) => s.playingId);
  const toggle = usePreviewStore((s) => s.toggle);
  const [editing, setEditing] = useState(null);

  // 처음 올린 사람에게 0뿐인 통계·수익이 방금 올린 블록보다 먼저 보이지 않게: 승인된 블록이 생기면
  const selling = !!mine?.some((u) => u.status === 'APPROVED');

  return (
    <section id="mine" className="mt-24 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h2 className="h-section">{t('sell.mine')}</h2>
        {user?.id && <Link to={`/creator/${user.id}`} className="btn-text" data-testid="my-creator-page"><span>{t('sell.myPage')}</span></Link>}
      </div>
      {selling && <CreatorStats refreshKey={mine.length} />}
      {selling && <EarningsCard />}
      <div className="mt-12" id="mine-list">
        {mine === null ? <BlockLoader small /> : mine.length === 0 ? (
          <p className="border-t border-line pt-6 text-muted">{t('sell.mineEmpty')}</p>
        ) : (
          <div className="rows">
            {mine.map((u) => {
              const on = u.status === 'APPROVED' && u.listed !== false;
              const status = u.status === 'APPROVED' && u.listed === false ? t('sell.unlisted') : t(`sell.status.${u.status}`, u.status);
              return (
                <div key={u.id} className="py-5" data-testid={`my-upload-${u.id}`}>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:flex-nowrap">
                    <span className="flex w-[104px] shrink-0 pl-2 pt-3" style={{ '--u': '16px' }} aria-hidden="true">
                      <GlassBlock category={u.category} cover={u.design?.coverUrl} n={Math.min(6, studsOf(u.duration))} on={playingId === u.id ? 1 : on ? 0.75 : 0.08} />
                    </span>
                    <div className="min-w-0 flex-1 basis-[200px]">
                      <p className="truncate text-[17px] font-medium">{u.title}</p>
                      <p className="text-[15px] text-muted">
                        {formatLength(u.duration)}, {u.price > 0 ? t('common.coins', { count: u.price }) : t('common.free')}
                        <span className="text-faint"> · {categoryLabel(u.category) || t('common.other')} · {talkLabel(u.talkType)}{u.recordedPlace ? ` · ${u.recordedPlace}` : ''}{u.design?.hasVideo ? ` · ${t('sell.kindVideo')}` : ''}</span>
                      </p>
                      {u.status === 'APPROVED' && uploadLine(u) && (
                        <p className="mt-1 text-[15px] text-muted" data-testid={`upload-numbers-${u.id}`}>
                          {uploadLine(u).split(' · ').map((part, i) => (
                            <React.Fragment key={part}>{i > 0 && ' · '}<span className="whitespace-nowrap">{part}</span></React.Fragment>
                          ))}
                        </p>
                      )}
                      {u.status === 'REJECTED' && u.reviewNote && <p className="mt-1 text-[15px] text-danger" data-testid={`review-note-${u.id}`}>{t('sell.reviewNote', { note: u.reviewNote })}</p>}
                    </div>
                    <div className="flex w-full items-center justify-between gap-5 sm:w-auto">
                      <span className={`flex items-center gap-2.5 whitespace-nowrap text-[15px] ${on || u.status !== 'APPROVED' ? TONE[u.status] || 'text-muted' : 'text-faint'}`}
                        data-testid={u.status === 'APPROVED' && u.listed === false ? `unlisted-${u.id}` : `status-${u.id}`}>{on && <span className="lit-dot" aria-hidden="true" />}{status}</span>
                      <span className="ml-auto flex items-center gap-5 sm:ml-0">
                        {/* 음량을 맞춘 뒤 상점에서 어떻게 들리는지 (검수 중에도) */}
                        {u.fileUrl && <button type="button" className="btn-text" aria-pressed={playingId === u.id} onClick={() => toggle(u)} data-testid={`listen-${u.id}`}><span>{t(playingId === u.id ? 'sell.listenStop' : 'sell.listen')}</span></button>}
                        <button type="button" className="btn-line btn-sm" aria-expanded={editing === u.id} onClick={() => setEditing(editing === u.id ? null : u.id)} data-testid={`edit-${u.id}`}>{t('sell.edit')}</button>
                      </span>
                    </div>
                  </div>
                  {editing === u.id && (
                    <EditUpload upload={u} priceSteps={PRICE_STEPS} maxPrice={maxPrice} onCancel={() => setEditing(null)}
                      onSaved={(next) => { setMine((list) => list.map((x) => (x.id === next.id ? next : x))); setEditing(null); }} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default MyUploads;
