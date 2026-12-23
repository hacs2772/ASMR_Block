import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { catalogApi } from '../../api/api';
import { BlockRow } from './BlockShelves';

/** 비슷한 소리 (같은 소분류 > 같은 묶음 > 겹치는 소리 느낌 태그): 옆으로 넘기는 선반 하나. 없으면 안 보임 */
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
      <h2 className="page h-section">{t('similar.title')}</h2>
      <BlockRow blocks={list} label={t('similar.title')} />
    </section>
  );
}

export default SimilarBlocks;
