import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import CreatorLinks from '../components/common/CreatorLinks';
import { catalogApi, errorMessage, followApi, hiddenApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import BlockShelves from '../components/block/BlockShelves';
import SimilarBlocks from '../components/block/SimilarBlocks';
import { useStopPreviewOnLeave } from '../hooks/usePreview';
import { categoryName, keepFacts, unbroken } from '../lib/blocks';
import { shareLink, shareLinks } from '../lib/share';
import useHiddenStore from '../store/hiddenStore';
import useAuthStore from '../store/authStore';

const SORTS = ['latest', 'popular'];
const PAGE = 24;

/**
 * 크리에이터 페이지 (블록 카드의 @닉네임 · 블록 공유 링크로 옴): 그 사람이 올린 블록을 모아 보기.
 * ?block=12 로 오면 그 블록을 맨 위에 "공유받은 블록"으로 (그 아래 비슷한 소리)
 */
function CreatorPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [params] = useSearchParams();
  const pinnedId = Number(params.get('block')) || null;
  const me = useAuthStore((s) => s.user);
  const addHidden = useHiddenStore((s) => s.add);
  const hiddenIds = useHiddenStore((s) => s.ids);
  const removeHidden = useHiddenStore((s) => s.remove);
  const [creator, setCreator] = useState(null);
  const [error, setError] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [sort, setSort] = useState('latest');
  const [list, setList] = useState(null);
  const [followBusy, setFollowBusy] = useState(false);
  useStopPreviewOnLeave();

  useEffect(() => {
    setCreator(null);
    setError(null);
    catalogApi.creator(id).then(setCreator).catch((e) => setError(errorMessage(e, t('creator.notFound'))));
  }, [id]);

  useEffect(() => {
    if (!pinnedId) { setPinned(null); return; }
    catalogApi.block(pinnedId).then((b) => setPinned(String(b.uploader?.id) === String(id) ? b : null)).catch(() => setPinned(null));
  }, [pinnedId, id]);

  const load = useCallback(async (page) => {
    const data = await catalogApi.blocks({ uploaderId: id, sort, page, size: PAGE });
    setList((prev) => ({
      items: page === 0 ? data.content : [...(prev?.items || []), ...data.content],
      page,
      hasNext: data.pageInfo?.hasNext,
    }));
  }, [id, sort]);
  useEffect(() => {
    setList(null);
    load(0).catch(() => setList({ items: [], page: 0, hasNext: false }));
  }, [load]);

  useEffect(() => {
    if (creator) document.title = `@${creator.nickname} · ASMR Block`;
    return () => { document.title = 'ASMR Block'; };
  }, [creator]);

  if (error) return <div className="page pt-20 sm:pt-28"><h1 className="h-page">{error}</h1><Link to="/shop" className="btn-text mt-5"><span>{t('wish.goShop')}</span></Link></div>;
  if (!creator) return <BlockLoader className="pt-24" label={t('common.loading')} />;

  const mine = me && String(me.id) === String(creator.id);
  // 이 페이지에서 신고 뒤 숨겼어도 바로 "숨긴 크리에이터"로 (hiddenStore)
  const hidden = creator.hidden || hiddenIds.includes(creator.id);
  // 크리에이터 숨기기 (V20): 숨기면 이 사람의 블록·조합이 나에게 안 보임 (이 페이지 블록 목록도 비움), 다시 보기로 되돌림
  const toggleHidden = async () => {
    try {
      if (hidden) {
        await hiddenApi.unhide(creator.id);
        removeHidden(creator.id);
        setCreator({ ...creator, hidden: false });
        toast.success(t('hide.undone'));
        load(0).catch(() => {});
      } else {
        await hiddenApi.hide(creator.id);
        addHidden(creator.id);
        setCreator({ ...creator, hidden: true, following: false });
        setList({ items: [], page: 0, hasNext: false });
        setPinned(null);
        toast.success(t('hide.done'));
      }
    } catch (e) {
      toast.error(errorMessage(e, t('hide.failed')));
    }
  };
  // 팔로우 (V26): 새 블록이 승인되면 알림. 로그인 안 했으면 안내만
  const toggleFollow = async () => {
    if (!me) {
      toast.info(t('follow.loginFirst'));
      return;
    }
    setFollowBusy(true);
    try {
      const res = creator.following ? await followApi.unfollow(creator.id) : await followApi.follow(creator.id);
      setCreator({ ...creator, following: res.following, followerCount: res.followerCount });
      toast.success(res.following ? t('follow.followed') : t('follow.unfollowed'));
    } catch (e) {
      toast.error(errorMessage(e, t('follow.failed')));
    } finally {
      setFollowBusy(false);
    }
  };
  const items = (list?.items || []).filter((b) => b.id !== pinned?.id);
  const triggers = (creator.triggers || []).map((name, i) => unbroken(categoryName(creator.triggerCodes?.[i], name)));

  return (
    <div className="pt-10 sm:pt-16">
      <section className="page">
        <div className="flex items-center gap-5 sm:gap-7">
          {creator.avatarUrl && (
            <img src={creator.avatarUrl} alt={t('cprofile.avatarAlt', { nickname: creator.nickname })} width={92} height={92}
              className="h-16 w-16 shrink-0 rounded-full object-cover sm:h-[92px] sm:w-[92px]" data-testid="creator-avatar" />
          )}
          <h1 className="h-page min-w-0 break-words" data-testid="creator-name">@{creator.nickname}</h1>
        </div>
        {creator.bio && <p className="mt-5 max-w-[36em] break-words" data-testid="creator-bio">{creator.bio}</p>}
        {triggers.length > 0 && <p className={`${creator.bio ? 'mt-1.5' : 'mt-5'} text-muted`}>{t('creator.records', { triggers: triggers.join(', ') })}</p>}
        <CreatorLinks links={creator.links} nickname={creator.nickname} />
        <p className="mt-3 text-[15px] text-faint">
          <span data-testid="creator-stats">{keepFacts(t('creator.stats', { blocks: creator.blockCount, collectors: creator.collectorCount, plays: creator.playCount }))}</span>
          {'\u00A0· '}
          <span data-testid="creator-follow-stats">{keepFacts(t('creator.more', { followers: creator.followerCount ?? 0, tingles: creator.tingleCount ?? 0 }))}</span>
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2">
          {!mine && !hidden && (
            <button type="button" className={creator.following ? 'btn-line' : 'btn-main'} onClick={toggleFollow} disabled={followBusy}
              aria-pressed={!!creator.following} data-testid="follow-creator">
              {creator.following && <span className="lit-dot" aria-hidden="true" />}{creator.following ? t('follow.following') : t('follow.follow')}
            </button>
          )}
          {mine && <Link to="/sell" className="btn-main">{t('creator.upload')}</Link>}
          {mine && <Link to="/profile#creator-profile" className="btn-text" data-testid="creator-edit-profile"><span>{t('cprofile.edit')}</span></Link>}
          <button type="button" className="btn-text" data-testid="share-creator"
            onClick={() => shareLink(t('creator.shareTitle', { nickname: creator.nickname }), shareLinks.creator(creator.id), t('creator.shareText', { nickname: creator.nickname }))}>
            <span>{t('share.button')}</span>
          </button>
          {me && !mine && !hidden && (
            <button type="button" className="min-h-[44px] text-[15px] text-faint hover:text-ink" onClick={toggleHidden} aria-label={t('hide.a11y', { nickname: creator.nickname })}
              data-testid="hide-creator">{t('hide.button')}</button>
          )}
        </div>

        {hidden && (
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-1 border-y border-line py-4" data-testid="creator-hidden">
            <p className="text-muted">{t('hide.hiddenBanner')}</p>
            <button type="button" className="btn-text" onClick={toggleHidden} data-testid="unhide-creator"><span>{t('hide.unhide')}</span></button>
          </div>
        )}
      </section>

      {pinned && !hidden && (
        <div className="mt-16" data-testid="pinned-block">
          <h2 className="page h-section">{t('creator.pinned')}</h2>
          <BlockShelves blocks={[pinned]} full />
          <SimilarBlocks blockId={pinned.id} className="mt-8" />
        </div>
      )}

      {!hidden && (
        <section className="mt-16">
          <div className="page flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
            <h2 className="h-section">{pinned ? t('creator.others') : t('creator.uploaded')}</h2>
            <div className="segs mt-1">
              {SORTS.map((s) => <button key={s} type="button" className="tab" aria-pressed={sort === s} onClick={() => setSort(s)}>{t(`creator.sort.${s}`)}</button>)}
            </div>
          </div>
          {list === null ? <BlockLoader className="mt-10" label={t('common.loading')} /> : items.length === 0 ? (
            <div className="page mt-6">
              <p className="text-muted">{pinned ? t('creator.noOthers') : t('creator.noBlocks')}</p>
              {mine && <Link to="/sell" className="btn-text mt-2"><span>{t('creator.first')}</span></Link>}
            </div>
          ) : (
            <>
              <div data-testid="creator-blocks"><BlockShelves blocks={items} hideCreator /></div>
              {list.hasNext && <div className="page mt-4"><button type="button" className="btn-line" onClick={() => load(list.page + 1)}>{t('common.more')}</button></div>}
            </>
          )}
        </section>
      )}
    </div>
  );
}

export default CreatorPage;
