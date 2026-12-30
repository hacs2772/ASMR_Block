import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { IoSearchOutline } from 'react-icons/io5';
import { useTranslation } from 'react-i18next';
import { catalogApi, recommendApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import BlockShelves from '../components/block/BlockShelves';
import { useFirstRunGuide } from '../components/guide/GuideModal';
import { useStopPreviewOnLeave } from '../hooks/usePreview';
import { categoryLabel, talkLabel } from '../lib/blocks';
import { recommendLine } from '../lib/recommend';
import useAuthStore from '../store/authStore';
import useWalletStore from '../store/walletStore';
import TriggerChip from '../components/common/TriggerChip';
import { useFeelTags } from '../components/common/FeelTags';

const TABS = ['trending', 'latest', 'free'];
const NONE = [];

/** 블록 상점: 원목 선반 여러 줄. 트리거 묶음(대분류) › 소분류, 말소리·소리 느낌으로 좁히기, 이름·크리에이터·녹음한 곳으로 찾기 */
function ShopPage() {
  const { t } = useTranslation();
  useStopPreviewOnLeave();
  // 첫 화면의 "블록 둘러보기" 버튼으로 처음 들어왔으면 한 번: 쓰는 법 안내
  const [fromHero] = useState(!!useLocation().state?.guide);
  useFirstRunGuide('welcome', fromHero);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'trending';
  const groupId = params.get('group') ? Number(params.get('group')) : null;
  const subId = params.get('sub') ? Number(params.get('sub')) : null;
  const talk = params.get('talk') || '';
  const tagId = params.get('feel') ? Number(params.get('feel')) : null;
  const feelTags = useFeelTags();
  const [narrow, setNarrow] = useState(!!talk || !!tagId);
  const [keyword, setKeyword] = useState(params.get('q') || '');
  const [query, setQuery] = useState(keyword);
  const [menu, setMenu] = useState(null);
  const [blocks, setBlocks] = useState(null);
  const [error, setError] = useState(null);
  const [rec, setRec] = useState(null);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  // 로그인했으면 "나에게 맞는" 탭 (내 취향 트리거로 고른 블록)
  const tabs = isAuthenticated ? ['trending', 'forYou', 'latest', 'free'] : TABS;

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v === null || v === '' || v === undefined ? next.delete(k) : next.set(k, v)));
    setParams(next, { replace: true });
  };

  // 트리거 버튼: 종류와 블록 수를 같이 받아서 한 번에 (블록이 하나도 없는 트리거·태그 버튼은 숨김, 수를 못 받으면 다 보여 줌).
  // 따로따로 그리면 버튼이 늘었다 줄면서 아래 선반이 밀림
  useEffect(() => {
    let alive = true;
    Promise.all([catalogApi.categories().catch(() => []), catalogApi.shopCounts().catch(() => null)])
      .then(([groups, counts]) => { if (alive) setMenu({ groups, counts }); });
    return () => { alive = false; };
  }, []);
  const groups = menu?.groups || NONE;
  const counts = menu?.counts;
  const has = (kind, id) => !counts || (counts[kind]?.[id] ?? 0) > 0;
  // 검색어는 잠깐 멈췄을 때 찾기
  useEffect(() => {
    const timer = setTimeout(() => setQuery(keyword.trim()), 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  // 고른 트리거 묶음이나 소분류 → 서버 categoryId (대분류로 찾으면 하위 포함)
  const categoryId = subId || groupId || undefined;
  const filtered = !!(categoryId || talk || query || tagId);

  useEffect(() => {
    let alive = true;
    setBlocks(null);
    setError(null);
    setRec(null);
    const forYou = tab === 'forYou' && isAuthenticated;
    const load = forYou && !filtered
      ? recommendApi.blocks(24).then((r) => { if (alive) setRec(r); return r.blocks; })
      : tab === 'trending' && !filtered
        ? catalogApi.trending(24)
        : catalogApi.blocks({
          categoryId, talkType: talk || undefined, keyword: query || undefined, tagIds: tagId || undefined,
          free: tab === 'free' ? true : undefined, sort: tab === 'trending' || forYou ? 'popular' : 'latest',
        }).then((p) => p.content);
    load.then((b) => alive && setBlocks(b)).catch((e) => alive && setError(e));
    return () => { alive = false; };
  }, [tab, categoryId, talk, tagId, query, filtered, isAuthenticated]);

  const group = useMemo(() => groups.find((g) => g.id === groupId), [groups, groupId]);
  // 고른 버튼은 블록이 없어도 그대로 (주소로 바로 열었을 때 풀 수 있게)
  const shownGroups = groups.filter((g) => g.id === groupId || has('categories', g.id));
  const shownSubs = (group?.children || []).filter((c) => c.id === subId || has('categories', c.id));
  const shownTags = feelTags.filter((tag) => tag.id === tagId || has('tags', tag.id));

  return (
    <div className="pt-10 sm:pt-14">
      <div className="page">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <h1 className="h-page">{t('shop.title')}</h1>
            <p className="mt-3 max-w-[34em] text-muted">{t('shop.lead')}</p>
          </div>
          <div className="w-full sm:w-80">
            <MyCoins />
            <label className="line-input line-sm flex items-center gap-3">
              <IoSearchOutline size={19} className="shrink-0 text-muted" />
              <input className="min-w-0 flex-1" value={keyword} onChange={(e) => setKeyword(e.target.value)}
                placeholder={t('shop.searchPh')} aria-label={t('shop.search')} data-testid="shop-search" />
            </label>
          </div>
        </div>

        <div className="tabs no-bar mt-9 overflow-x-auto">
          {tabs.map((key) => (
            <button key={key} type="button" className="tab" aria-pressed={tab === key} onClick={() => set({ tab: key === 'trending' ? null : key })} data-testid={`shop-tab-${key}`}>
              {t(`shop.tabs.${key}`)}
            </button>
          ))}
        </div>

        {menu && (
          <>
            {/* 트리거 고르기: 휴대폰은 한 줄로 옆으로 넘기기 (여러 줄이면 첫 블록이 화면 아래로 밀림) */}
            <div className="chip-row mt-4">
              <button type="button" className={`chip ${!groupId ? 'chip-on' : ''}`} onClick={() => set({ group: null, sub: null })}>{t('shop.allTriggers')}</button>
              {shownGroups.map((g) => (
                <TriggerChip key={g.id} color={g.color} on={groupId === g.id} onClick={() => set({ group: g.id, sub: null })}
                  data-testid={`shop-group-${g.code}`}>{categoryLabel(g)}</TriggerChip>
              ))}
            </div>
            {group && shownSubs.length > 0 && (
              <div className="chip-row mt-2" data-testid="shop-subs">
                {shownSubs.map((c) => (
                  <button key={c.id} type="button" className={`chip ${subId === c.id ? 'chip-on' : ''}`} aria-pressed={subId === c.id}
                    onClick={() => set({ sub: subId === c.id ? null : c.id })}>{categoryLabel(c)}</button>
                ))}
              </div>
            )}

            {/* 말소리·소리 느낌은 눌러서 펼침 (고른 것이 있으면 열린 채로) */}
            <button type="button" className="btn-text mt-2" aria-expanded={narrow} onClick={() => setNarrow(!narrow)} data-testid="shop-narrow"><span>{t(narrow ? 'shop.narrowClose' : 'shop.narrow')}</span></button>
            {narrow && (
              <div className="fade-in">
                <div className="chip-row">
                  {['', 'NONE', 'WHISPER'].map((type) => (
                    <button key={type || 'all'} type="button" className={`chip ${talk === type ? 'chip-on' : ''}`} onClick={() => set({ talk: type })}>
                      {type ? t('shop.onlyTalk', { talk: talkLabel(type) }) : t('shop.allTalk')}
                    </button>
                  ))}
                </div>
                {shownTags.length > 0 && (
                  <div className="chip-row mt-2" data-testid="shop-feel">
                    <button type="button" className={`chip ${!tagId ? 'chip-on' : ''}`} onClick={() => set({ feel: null })}>{t('feel.all')}</button>
                    {shownTags.map((tag) => (
                      <button key={tag.id} type="button" className={`chip ${tagId === tag.id ? 'chip-on' : ''}`}
                        onClick={() => set({ feel: tagId === tag.id ? null : tag.id })} data-testid={`shop-feel-${tag.code}`}>#{tag.name}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
        {rec && <p className="mt-6 text-muted" data-testid="rec-line">{recommendLine(rec)}</p>}
      </div>

      {error ? (
        <p className="page mt-14 text-muted">{t('shop.offline')}</p>
      ) : blocks === null || !menu ? (
        <BlockLoader className="mt-20" />
      ) : blocks.length === 0 ? (
        <p className="page mt-14 text-muted">{t('shop.empty')}</p>
      ) : (
        <BlockShelves blocks={blocks} className="mt-2" />
      )}
      {(error || (blocks && menu)) && (
        <p className="page mt-6 text-muted">
          {t('requests.shopAsk')} <Link to="/requests" className="btn-text ml-1 align-middle" data-testid="shop-request-link"><span>{t('requests.shopLink')}</span></Link>
        </p>
      )}
    </div>
  );
}

/** 로그인했으면 "내 코인 N" (누르면 내 정보의 코인 내역) */
function MyCoins() {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const wallet = useWalletStore((s) => s.wallet);
  const load = useWalletStore((s) => s.load);
  useEffect(() => { if (isAuthenticated) load(); }, [isAuthenticated, load]);
  if (!isAuthenticated) return null;
  // 코인 수가 오기 전에도 자리는 그대로 (휴대폰에서 아래가 밀리지 않게)
  if (!wallet) return <span className="block h-[44px]" aria-hidden="true" />;
  return (
    <Link to="/profile#coins" className="btn-text" data-testid="my-coins"><span>{t('coin.mine', { count: wallet.balance })}</span></Link>
  );
}

export default ShopPage;
