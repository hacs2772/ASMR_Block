import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { editorBlockOf, mainLayout } from '../../lib/editorLogic';
import { categoryName, formatDuration, formatLength } from '../../lib/blocks';
import { studsOf } from '../../lib/glass';
import useEditorStore from '../../store/editorStore';
import GlassBlock from '../brand/GlassBlock';
import BlockLoader from '../brand/BlockLoader';
import { dragHandlers, FACE, geo, useDragStore } from './drag';
import TriggerChip from '../common/TriggerChip';

const TRAY_U = 24;

/**
 * 내 블록함 (블록 상점에서 담은 블록만, 로그인 전이면 무료 블록): 누르면 첫째 줄 끝에 딸깍, 끌면 원하는 자리에.
 * 나무판 블록을 여기로 끌어오면 빼기
 */
function BlockShelf({ library, guest = false }) {
  const { t } = useTranslation();
  const [groupId, setGroupId] = useState(null);
  const mixTarget = useEditorStore((s) => s.mixTarget);
  const setMixTarget = useEditorStore((s) => s.setMixTarget);
  const dragFromBoard = useDragStore((s) => !!s.drag && s.drag.source.kind !== 'new');
  const dropHere = useDragStore((s) => s.drag?.preview?.row === 'box');

  const groups = useMemo(() => {
    const map = new Map();
    (library || []).forEach((b) => {
      const c = b.category;
      if (c) map.set(c.parentId ?? c.id, { id: c.parentId ?? c.id, code: c.groupCode ?? c.parentCode ?? c.code, name: c.parentName ?? c.name, color: c.color });
    });
    return [...map.values()];
  }, [library]);
  const blocks = (library || []).filter((b) => groupId === null || (b.category?.parentId ?? b.category?.id) === groupId);

  return (
    <section ref={(el) => { geo.shelf = el; }} className="relative border-t border-line pt-6" aria-label={t('shelf.title')} data-testid="shelf">
      <div className="flex flex-wrap items-baseline gap-x-3">
        {mixTarget !== null ? (
          <>
            <p className="font-medium text-lamp-text">{t('shelf.forLayer', { time: formatDuration(mixTarget) })}</p>
            <button type="button" className="btn-text ml-auto" onClick={() => setMixTarget(null)}><span>{t('common.cancel')}</span></button>
          </>
        ) : (
          <>
            <p className="font-medium">{t(guest ? 'shelf.guestTitle' : 'shelf.title')}</p>
            <p className="order-last w-full text-[15px] text-faint sm:order-none sm:w-auto">{t('shelf.tapHint')}</p>
            <Link to="/shop" className="btn-text ml-auto"><span>{t('shelf.more')}</span></Link>
          </>
        )}
      </div>

      {library === null ? <BlockLoader small /> : library.length === 0 ? (
        <div className="py-6">
          <p className="text-ink">{t('shelf.emptyTitle')}</p>
          <p className="mt-1 max-w-[34em] text-[15px] text-muted">{t('shelf.emptyBody')}</p>
          <Link to="/shop" className="btn-line mt-5">{t('shelf.goShop')}</Link>
        </div>
      ) : (
        <>
          {groups.length > 1 && (
            <div className="chip-row mt-1">
              <button type="button" className={`chip ${groupId === null ? 'chip-on' : ''}`} aria-pressed={groupId === null} onClick={() => setGroupId(null)}>{t('shelf.all')}</button>
              {groups.map((g) => (
                <TriggerChip key={g.id} color={g.color} on={groupId === g.id} onClick={() => setGroupId(g.id)}>{categoryName(g.code, g.name)}</TriggerChip>
              ))}
            </div>
          )}
          <div className={`tray no-bar ${blocks.length > 6 ? 'tray-two' : ''}`} style={{ '--u': `${TRAY_U}px` }}>
            {blocks.map((b) => <Tile key={b.id} block={b} />)}
          </div>
        </>
      )}

      {dragFromBoard && (
        <div className={`pointer-events-none absolute -inset-x-5 bottom-0 top-px z-10 flex items-center justify-center gap-3 bg-night/90 text-[17px] transition-colors sm:-inset-x-2 ${dropHere ? 'text-ink' : 'text-muted'}`}>
          {dropHere && <span className="lit-dot" aria-hidden="true" />}{t('shelf.dropToRemove')}
        </div>
      )}
    </section>
  );
}

function Tile({ block }) {
  const { t } = useTranslation();
  const n = studsOf(block.duration);
  const add = () => {
    const e = useEditorStore.getState();
    const b = editorBlockOf(block);
    if (e.mixTarget !== null) e.addMix(b, e.mixTarget);
    else {
      e.addMain(b);
      // 방금 끼운 블록이 보이게 판을 넘김 (판이 그만큼 길어진 다음에)
      setTimeout(() => {
        const s = geo.scroller;
        const placed = mainLayout(useEditorStore.getState().main.items);
        const end = placed.length ? geo.edge + (placed[placed.length - 1].x + placed[placed.length - 1].n) * geo.u : 0;
        if (s && (end > s.scrollLeft + s.clientWidth - 24 || end < s.scrollLeft)) s.scrollTo({ left: end - s.clientWidth * 0.8, behavior: 'smooth' });
      }, 50);
    }
  };
  const handlers = dragHandlers({
    source: () => ({ kind: 'new', block: editorBlockOf(block) }),
    getSize: () => ({ width: n * geo.u, height: FACE * geo.u }),
    onClick: add,
  });
  return (
    <div {...handlers} className="tray-item lightable" style={{ '--n': n }} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); add(); } }}
      aria-label={t('shelf.insert', { title: `${block.title} ${formatLength(block.duration)}` })} data-testid={`tile-${block.id}`}>
      <GlassBlock category={block.category} cover={block.design?.coverUrl} n={n} />
      <span className="mt-3 line-clamp-2 text-[14px] leading-snug text-muted">{block.title}</span>{' '}
      <span className="text-[13px] text-faint">{formatLength(block.duration)}</span>
    </div>
  );
}

/** 끄는 동안 손가락(마우스)을 따라다니는 블록: 들고 있는 동안 불이 켜지고, 얹을 자리면 그 시각이 보임. 위치는 drag.js가 DOM에 직접 넣음 */
export function DragGhost() {
  const { t } = useTranslation();
  const drag = useDragStore((s) => s.drag);
  if (!drag) return null;
  const b = drag.source.block;
  return (
    <div ref={(el) => { geo.ghost = el; }} className="drag-ghost left-0 top-0" style={{ '--u': `${geo.u}px`, transform: 'translate(-999px,-999px)' }} data-testid="drag-ghost">
      <GlassBlock category={b.category} cover={b.design?.coverUrl} n={studsOf(b.duration)} on={0.95}>
        {drag.preview?.row === 'mix' && <span className="board-time">{t('board.fromTime', { time: formatDuration(drag.preview.start) })}</span>}
      </GlassBlock>
    </div>
  );
}

export default BlockShelf;
