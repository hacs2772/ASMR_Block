import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import GlassBlock from '../brand/GlassBlock';

/** 블록 판매 안내: 왼쪽 글, 오른쪽 선반에 내 블록이 하나 놓인 모습 */
function SellSection() {
  const { t } = useTranslation();
  return (
    <section className="page mt-[clamp(72px,8vw,120px)] grid items-center gap-x-16 gap-y-2 md:grid-cols-[1fr_1.05fr]">
      <div>
        <h2 className="h-section">{t('home.sellTitle')}</h2>
        <p className="mt-4 max-w-[30em] text-muted">{t('home.sell1')} {t('home.sell2')}</p>
        <Link to="/sell" className="btn-line mt-7" data-testid="home-sell">{t('home.sellGo')}</Link>
      </div>
      <SampleBlock />
    </section>
  );
}

/** 선반에 놓인 블록 하나 (보기만, 판매 화면 로그인 전에도) */
export function SampleBlock() {
  const { t } = useTranslation();
  return (
    <div className="shelf shelf-cut" style={{ '--u': '56px' }} aria-hidden="true">
      <div className="shelf-line justify-center">
        <div className="shelf-item lightable" style={{ '--n': 4, '--on': 0.92 }}>
          <span className="shelf-block"><GlassBlock category={{ code: 'scratch.mic', groupCode: 'scratch' }} n={4} glow="s" /></span>
          <div className="shelf-label">
            <p className="text-[17px] font-medium">{t('home.sellSample')}</p>
            <p className="text-[15px] text-muted">{t('home.sellCoins')}, {t('home.sellNick')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SellSection;
