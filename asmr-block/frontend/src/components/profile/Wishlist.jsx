import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { wishApi } from '../../api/api';
import { BlockRow } from '../block/BlockShelves';
import Setting from './Setting';

/** 내 정보 "찜한 블록" (V25): 선반 한 줄. 담거나 사면 저절로 빠짐, 하트를 다시 누르면 빠짐 */
function Wishlist() {
  const { t } = useTranslation();
  const [list, setList] = useState(null);
  useEffect(() => { wishApi.list().then(setList).catch(() => setList([])); }, []);
  if (list === null) return null;
  const drop = (block) => setList((l) => l.filter((b) => b.id !== block.id));

  if (!list.length) {
    return (
      <div className="page">
        <Setting title={t('wish.title')} testId="wishlist" hint={t('wish.empty')}>
          <Link to="/shop" className="btn-text"><span>{t('wish.goShop')}</span></Link>
        </Setting>
      </div>
    );
  }
  return (
    <section className="pb-4" data-testid="wishlist">
      <div className="page"><h2 className="setting-title border-t border-line pt-9 sm:pt-11">{t('wish.title')} <span className="ml-2 font-sans text-[15px] tracking-normal text-faint">{t('wish.count', { count: list.length })}</span></h2></div>
      <BlockRow blocks={list} label={t('wish.title')} onCollected={drop} onWishChange={(b, on) => !on && drop(b)} />
    </section>
  );
}

export default Wishlist;
