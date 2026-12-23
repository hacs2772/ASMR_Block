import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { IoShareSocialOutline } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { catalogApi, coinApi, errorMessage, libraryApi } from '../../api/api';
import useGoLogin from '../../hooks/useGoLogin';
import { useLiveLight, usePreviewStore } from '../../hooks/usePreview';
import { formatLength, groupLabel, noteOf, talkLabel } from '../../lib/blocks';
import { studsOf } from '../../lib/glass';
import { shareLink, shareLinks } from '../../lib/share';
import useAuthStore from '../../store/authStore';
import useHiddenStore from '../../store/hiddenStore';
import GlassBlock from '../brand/GlassBlock';
import { useBuy } from '../coin/BuyModal';
import { FeelTagLine } from '../common/FeelTags';
import { ReportButton } from '../common/Report';
import { useVideoModal } from './VideoModal';
import WishButton from './WishButton';

/** 선반에 놓을 때 가장 긴 블록 (이보다 긴 소리도 이만큼만 그림, 길이는 글로) */
export const MAX_SHELF_STUDS = 8;
export const shelfStuds = (block, max = MAX_SHELF_STUDS) => Math.min(max, studsOf(block.duration));

/**
 * 선반 위 블록 하나 + 아래 이름표: 블록을 누르면 먼저 들어 보기(소리에 맞춰 불이 켜짐).
 * 이름표 = 이름 · 길이 · 값 · 트리거 · 크리에이터 · 녹음한 곳, 담기.
 * preview = 올리기 미리보기(담기 등은 모양만, light = 켜진 정도), hideCreator = 크리에이터 페이지 안, full = 한 줄 소개까지
 */
function ShelfBlock({ block, width, maxStuds, onCollected, onWishChange, preview = false, light: level, hideCreator = false, full = false }) {
  const { t } = useTranslation();
  const playing = usePreviewStore((s) => s.playingId !== null && s.playingId === block.id);
  const toggle = usePreviewStore((s) => s.toggle);
  const openVideo = useVideoModal((s) => s.open);
  const me = useAuthStore((s) => s.user);
  const hidden = useHiddenStore((s) => !preview && s.ids.includes(block.uploader?.id));
  const light = useLiveLight(playing);
  if (hidden) return null;

  const n = shelfStuds(block, maxStuds);
  const paid = block.price > 0;
  const canListen = !!(block.fileUrl || block.previewUrl);
  const mine = !!me && block.uploader?.id === me.id;
  const note = full ? noteOf(block.description) : null;

  return (
    <article className="shelf-item" style={{ '--n': n, width }} data-testid={`block-${block.id}`}>
      <button type="button" ref={light} className="lightable shelf-block" style={level === undefined ? undefined : { '--on': level }} disabled={!canListen} aria-pressed={playing}
        aria-label={t(paid && !block.owned ? 'block.listenPaid' : 'block.listenTo', { title: block.title })}
        onClick={() => toggle(block)} data-testid={`preview-${block.id}`}>
        <GlassBlock category={block.category} cover={block.design?.coverUrl} n={n} glow="s" />
      </button>

      <div className="shelf-label">
        <h3 className="line-clamp-2 text-[17px] font-medium leading-snug tracking-[-0.02em]">{block.title}</h3>
        <p className="text-[15px] text-muted">
          <span className="whitespace-nowrap">{formatLength(block.duration)}</span>, <span className="whitespace-nowrap" data-testid={`price-${block.id}`}>{paid ? t('common.coins', { count: block.price }) : t('common.free')}</span>
        </p>
        <p className="mt-1.5 text-[14px] leading-normal text-faint">
          {block.category && <><span className="whitespace-nowrap">{groupLabel(block.category)}</span> · </>}<span className="whitespace-nowrap">{talkLabel(block.talkType)}</span>{block.design?.hasVideo && <> · <span className="whitespace-nowrap">{t('block.video')}</span></>}
        </p>
        <FeelTagLine tags={block.tags} />
        <p className="text-[14px] leading-normal text-faint">
          {!hideCreator && (block.uploader?.id && !preview
            ? <Link to={`/creator/${block.uploader.id}`} className="hover:text-ink" data-testid={`creator-link-${block.id}`}>@{block.uploader.nickname}</Link>
            : <span>@{block.uploader?.nickname}</span>)}
          {block.recordedPlace && <>{!hideCreator && ', '}{block.recordedPlace}</>}
        </p>
        {note && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{note}</p>}

        {preview ? <span className="btn-text pointer-events-none"><span>{t('block.add')}</span></span> : (
          <div className="flex flex-wrap items-center gap-x-1">
            <CollectBlockButton block={block} onCollected={onCollected} />
            <span className="-mr-2 ml-auto flex items-center text-faint">
              {block.design?.hasVideo && block.design.videoUrl && (
                <button type="button" onClick={() => openVideo(block)} className="flex min-h-[44px] items-center px-2 text-[14px] text-muted hover:text-ink" data-testid={`watch-${block.id}`}>{t('block.watchVideo')}</button>
              )}
              {me && !block.owned && !mine && <WishButton block={block} onChange={onWishChange} />}
              <button type="button" aria-label={t('block.shareThis', { title: block.title })} data-testid={`share-block-${block.id}`}
                onClick={() => shareLink(block.title, shareLinks.block(block.id), t('block.shareText', { title: block.title, nickname: block.uploader?.nickname ?? '' }))}
                className="flex h-11 w-9 items-center justify-center hover:text-ink">
                <IoShareSocialOutline size={17} />
              </button>
              {!mine && (
                <ReportButton target={{ type: 'BLOCK', id: block.id, title: block.title }} owner={block.uploader?.id ? block.uploader : null}
                  label="" className="flex h-11 w-9 items-center justify-center" testId={`report-block-${block.id}`} />
              )}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}

/** 블록 담기: 무료는 바로, 유료는 코인으로 사기(확인 창), 이미 있으면 "블록함에 있음" */
export function CollectBlockButton({ block, onCollected }) {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const goLogin = useGoLogin();
  const [owned, setOwned] = useState(block.owned);
  const [busy, setBusy] = useState(false);

  if (owned) return <span className="flex min-h-[44px] items-center text-[15px] text-faint">{t('block.inBox')}</span>;
  if (block.price > 0) {
    const buy = () => {
      if (!isAuthenticated) return goLogin();
      useBuy.getState().open({
        kind: 'block', title: block.title, price: block.price,
        run: (price) => coinApi.purchase(block.id, price),
        reload: async () => ({ price: (await catalogApi.block(block.id)).price }),
        onDone: () => {
          setOwned(true);
          toast.success(t('coin.bought', { title: block.title }));
          onCollected?.(block);
        },
      });
      return undefined;
    };
    return (
      <button type="button" className="btn-text" onClick={buy} aria-label={t('coin.buy', { count: block.price })} data-testid={`buy-block-${block.id}`}><span>{t('coin.buyShort')}</span></button>
    );
  }
  const collect = async () => {
    if (!isAuthenticated) return goLogin();
    setBusy(true);
    try {
      await libraryApi.add(block.id);
      setOwned(true);
      toast.success(t('block.added', { title: block.title }));
      onCollected?.(block);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  return (
    <button type="button" className="btn-text" onClick={collect} disabled={busy} data-testid={`collect-block-${block.id}`}><span>{t('block.add')}</span></button>
  );
}

export default ShelfBlock;
