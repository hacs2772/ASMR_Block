import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import LanguageSwitch from '../locales/LanguageSwitch';
import authApi from '../api/authApi';
import { errorMessage, sleepApi, wishApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import { useStopPreviewOnLeave } from '../hooks/usePreview';
import useAuthStore from '../store/authStore';
import WalletCard from '../components/coin/WalletCard';
import SleepWeek from '../components/sleep/SleepWeek';
import ClaimAccount from '../components/profile/ClaimAccount';
import CreatorProfileCard from '../components/profile/CreatorProfileCard';
import Following from '../components/profile/Following';
import HiddenCreators from '../components/profile/HiddenCreators';
import InviteCard from '../components/profile/InviteCard';
import Setting from '../components/profile/Setting';
import Wishlist from '../components/profile/Wishlist';

/** 내 정보: (베타 손님이면 내 계정으로 만들기 →) 최근 7일 잠 기록 → 찜한 블록 → 내 코인 → 친구 초대 → 팔로우 → 크리에이터 소개 → 숨긴 크리에이터 → 계정(닉네임·언어·로그아웃·탈퇴) */
function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isAuthenticated, updateMe, logout } = useAuthStore();
  const [nickname, setNickname] = useState(user?.nickname || '');
  const [saving, setSaving] = useState(false);
  const { hash } = useLocation();
  useStopPreviewOnLeave();
  // 맨 위 두 칸(잠 기록·찜한 블록)이 온 다음에 한 번에 보여 줌. 아래 칸이 먼저 보이면 뒤늦게 온 두 칸이 밀어냄
  const [first, setFirst] = useState(null);
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    Promise.all([sleepApi.week().catch(() => ({ nights: [], goodTriggers: [] })), wishApi.list().catch(() => [])])
      .then(([week, wishes]) => { if (alive) setFirst({ week, wishes }); });
    return () => { alive = false; };
  }, [isAuthenticated]);
  // "내 코인 보기"(/profile#coins)·"소개 꾸미기"(/profile#creator-profile)로 오면 그 칸으로
  useEffect(() => {
    if (!first || (hash !== '#coins' && hash !== '#creator-profile')) return undefined;
    const timer = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 150);
    return () => clearTimeout(timer);
  }, [hash, first]);
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: `/profile${hash}` }} />;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const result = await updateMe({ nickname: nickname.trim() });
    setSaving(false);
    if (result.success) toast.success(t('profile.saved')); else toast.error(t('profile.saveFailed'));
  };

  const leave = async () => {
    if (!window.confirm(t('profile.confirmLeave'))) return;
    try {
      await authApi.deleteMe();
      await logout();
      toast.success(t('profile.left'));
      navigate('/');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="pt-10 sm:pt-16">
      <div className="page">
        <h1 className="h-page break-words">{user?.nickname}</h1>
        <p className="mt-2 text-muted">{user?.guest ? t('claim.guest') : user?.email}</p>
        <nav className="mb-9 mt-5 flex flex-wrap gap-x-8 sm:mb-11">
          <Link to="/me/combos" className="btn-text"><span>{t('profile.myCombos')}</span></Link>
          <Link to="/sell#mine" className="btn-text"><span>{t('profile.uploads')}</span></Link>
        </nav>
        <ClaimAccount open={hash === '#claim'} />
        {first ? <SleepWeek first={first.week} /> : <BlockLoader />}
      </div>
      {first && <Wishlist first={first.wishes} />}
      {/* 아래 칸도 지금 받기 시작하고, 보이는 것만 같이 */}
      <div className="page" hidden={!first}>
        <WalletCard />
        <InviteCard />
        <Following />
        <CreatorProfileCard />
        <HiddenCreators />
        <Setting title={t('profile.account')} testId="account">
          <form onSubmit={save} className="max-w-xl">
            <label className="block" htmlFor="nickname"><span className="label">{t('profile.nickname')}</span></label>
            <div className="flex gap-2.5">
              <input id="nickname" className="input min-w-0 flex-1" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} required />
              <button type="submit" className="btn-line shrink-0" disabled={saving || nickname.trim() === user?.nickname}>{t('profile.save')}</button>
            </div>
          </form>
          <div className="mt-7 flex flex-wrap items-center gap-x-8">
            <span className="font-medium">{t('profile.language')}</span>
            <LanguageSwitch />
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
            <button type="button" className="btn-line" onClick={async () => { await logout(); navigate('/'); }}>{t('profile.logout')}</button>
            <button type="button" className="min-h-[44px] text-[15px] text-faint hover:text-danger" onClick={leave}>{t('profile.leave')}</button>
          </div>
        </Setting>
      </div>
    </div>
  );
}

export default ProfilePage;
