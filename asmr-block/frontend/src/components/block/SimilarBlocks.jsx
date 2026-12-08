import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { catalogApi } from '../../api/api';
import BlockProductCard from './BlockProductCard';

/** 비슷한 소리 (같은 소분류 > 같은 묶음 > 겹치는 소리 느낌 태그). 없으면 안 보임 */
function SimilarBlocks({ blockId, className = '' }) {
  const { t } = useTranslation();
  const [list, setList] = useState(null);
  useEffect(() => {
    setList(null);
    catalogApi.similar(blockId, 8).then(setList).catch(() => setList([]));
  }, [blockId]);
  if (!list || list.length === 0) return null;
  return (
    <section className={className} data-testid="similar-blocks">
      <h2 className="text-xl font-extrabold">{t('similar.title')}</h2>
      <div className="shelf-row mt-4">
        {list.map((b) => <BlockProductCard key={b.id} block={b} />)}
      </div>
    </section>
  );
}

export default SimilarBlocks;
