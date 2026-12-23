import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { playlistApi, recommendApi } from '../api/api';
import { recommendLine } from '../lib/recommend';
import BlockLoader from '../components/brand/BlockLoader';
import ComboCard from '../components/playlist/ComboCard';
import useAuthStore from '../store/authStore';

const SORTS = ['trending', 'latest', 'popular'];

/** 추천 조합: 다른 사람이 쌓은 조합을 들어 보고, 마음에 들면 한 번에 담기 (블록 + 조합) */
function CombosPage() {
  const { t } = useTranslation();
  const [sort, setSort] = useState('trending');
  const [combos, setCombos] = useState(null);
  const [rec, setRec] = useState(null);
  const userId = useAuthStore((s) => s.user?.id);
  // 로그인했으면 "나에게 맞는" (내 취향 트리거가 든 조합)
  const sorts = userId ? ['trending', 'forYou', 'latest', 'popular'] : SORTS;

  useEffect(() => {
    let alive = true;
    setCombos(null);
    setRec(null);
    const load = sort === 'forYou' && userId
      ? recommendApi.combos(24).then((r) => { if (alive) setRec(r); return r.combos; })
      : sort === 'trending' || sort === 'forYou' ? playlistApi.trending(24) : playlistApi.public(sort).then((p) => p.content);
    load.then((c) => alive && setCombos(c)).catch(() => alive && setCombos([]));
    return () => { alive = false; };
  }, [sort, userId]);

  return (
    <div className="page pt-10 sm:pt-14">
      <h1 className="h-page">{t('combos.title')}</h1>
      <p className="mt-3 max-w-[36em] text-muted">{t('combos.lead')}</p>
      <div className="tabs no-bar mt-9 overflow-x-auto">
        {sorts.map((s) => (
          <button key={s} type="button" className="tab" aria-pressed={sort === s} onClick={() => setSort(s)} data-testid={`combos-sort-${s}`}>{t(`combos.sort.${s}`)}</button>
        ))}
      </div>
      {rec && <p className="mt-5 text-muted" data-testid="rec-line">{recommendLine(rec, 'combos')}</p>}
      {combos === null ? <BlockLoader className="mt-20" /> : combos.length === 0 ? (
        <div className="mt-12">
          <p className="text-muted">{t('combos.empty')}</p>
          <Link to="/create" className="btn-main mt-6">{t('home.buildHere')}</Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-x-12 gap-y-14 md:grid-cols-2">
          {combos.map((c) => <ComboCard key={c.id} combo={c} />)}
        </div>
      )}
    </div>
  );
}

export default CombosPage;
