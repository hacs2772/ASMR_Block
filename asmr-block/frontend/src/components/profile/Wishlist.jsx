import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IoHeart } from 'react-icons/io5';
import { useTranslation } from 'react-i18next';
import { wishApi } from '../../api/api';
import BlockProductCard from '../block/BlockProductCard';

/** 내 정보 "찜한 블록" (V25): 담거나 사면 저절로 빠짐, 하트를 다시 누르면 빠짐 */
function Wishlist({ className = '' }) {
  const { t } = useTranslation();
  const [list, setList] = useState(null);
  useEffect(() => { wishApi.list().then(setList).catch(() => setList([])); }, []);
  if (list === null) return null;
  const drop = (block) => setList((l) => l.filter((b) => b.id !== block.id));

  return (
    <section className={`card p-5 ${className}`} data-testid="wishlist">
      <div className="flex items-center gap-3">
        <IoHeart size={20} className="shrink-0 text-pink-text" />
        <p className="mr-auto font-extrabold">{t('wish.title')}</p>
        {list.length > 0 && <span className="text-xs text-faint">{t('wish.count', { count: list.length })}</span>}
      </div>
      {list.length === 0 ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t('wish.empty')} <Link to="/shop" className="font-bold text-pink-text hover:underline">{t('wish.goShop')}</Link>
        </p>
      ) : (
        // 내 정보는 좁아서: 휴대폰은 옆으로 넘기기, 넓으면 두 칸
        <div className="-mx-5 mt-4 flex snap-x gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0">
          {list.map((b) => (
            <div key={b.id} className="w-[80%] max-w-[280px] shrink-0 snap-start sm:w-auto sm:max-w-none">
              <BlockProductCard block={b} onCollected={drop} onWishChange={(blk, on) => !on && drop(blk)} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default Wishlist;
