import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { errorMessage, sellerApi } from '../api/api';
import BetaLoginButton from '../components/common/BetaLoginButton';
import LoadFailed from '../components/common/LoadFailed';
import { SampleBlock } from '../components/home/SellSection';
import MyUploads from '../components/sell/MyUploads';
import UploadForm from '../components/sell/UploadForm';
import WantedSounds from '../components/sell/WantedSounds';
import { useStopPreviewOnLeave } from '../hooks/usePreview';
import useLangChange from '../locales/useLangChange';
import useAuthStore from '../store/authStore';

/** 블록 판매 (크리에이터): 내 트리거 녹음을 블록으로 올리기 → 요즘 듣고 싶어 하는 소리 → 내가 올린 블록(통계·수익·고치기) */
function SellPage() {
  useStopPreviewOnLeave();
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { hash } = useLocation();
  const [policy, setPolicy] = useState(null);
  const [mine, setMine] = useState(null);

  useEffect(() => { sellerApi.policy().then(setPolicy).catch(() => {}); }, []);
  const [failed, setFailed] = useState(null);
  const loadMine = useCallback(() => {
    setFailed(null);
    return sellerApi.mine().then((p) => setMine(p.content)).catch((e) => setFailed(errorMessage(e)));
  }, []);
  useEffect(() => { if (isAuthenticated) loadMine(); }, [isAuthenticated, loadMine]);
  // 올리고 나면 방금 올린 블록(검수 중)이 보이게
  const showMine = () => loadMine().then(() => document.getElementById('mine-list')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  useLangChange(() => { if (isAuthenticated) loadMine(); });
  useEffect(() => {
    if (hash === '#mine' && mine) document.getElementById('mine')?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, mine]);

  const head = (
    <>
      <h1 className="h-page">{t('sell.title')}</h1>
      <p className="mt-4 max-w-[36em] text-muted">{t('sell.lead')}</p>
      <Link to="/sell/guide" className="btn-text mt-3" data-testid="sell-recording-guide"><span>{t('rec.linkTitle')}</span></Link>
    </>
  );
  if (!isAuthenticated) {
    return (
      <div className="page grid items-center gap-x-16 gap-y-6 pt-10 sm:pt-16 lg:grid-cols-[1fr_1.05fr]">
        <div>
          {head}
          <BetaLoginButton className="mt-8 max-w-sm" />
          <div className="mt-4 flex gap-8">
            <Link to="/login" state={{ from: '/sell' }} className="btn-text"><span>{t('sell.login')}</span></Link>
            <Link to="/signup" state={{ from: '/sell' }} className="btn-text"><span>{t('sell.signup')}</span></Link>
          </div>
        </div>
        <SampleBlock />
      </div>
    );
  }
  return (
    <div className="page pt-10 sm:pt-16">
      {head}
      <div className="mt-12"><UploadForm policy={policy} onUploaded={showMine} /></div>
      <WantedSounds className="mt-24" />
      {failed && !mine ? <LoadFailed message={failed} onRetry={loadMine} className="mt-24 border-t border-line pt-6" /> : <MyUploads mine={mine} setMine={setMine} maxPrice={policy?.maxPrice ?? 100} />}
    </div>
  );
}

export default SellPage;
