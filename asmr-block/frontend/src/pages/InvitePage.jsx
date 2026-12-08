import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { IoGift } from 'react-icons/io5';
import { useTranslation } from 'react-i18next';
import { errorMessage, inviteApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import BetaLoginButton from '../components/common/BetaLoginButton';
import { savePendingInvite } from '../lib/invite';
import useAuthStore from '../store/authStore';

/**
 * 친구 초대 링크 /i/{code}: 누가 초대했는지 보여 주고 코드를 맡겨 둠 → 로그인하면 InviteRedeemer가 넣음.
 * 이미 로그인했으면 맡기고 바로 홈으로 (거기서 넣어 줌)
 */
function InvitePage() {
  const { t } = useTranslation();
  const { code } = useParams();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    inviteApi.lookup(code).then((x) => { setInfo(x); savePendingInvite(x.code); })
      .catch((e) => setError(errorMessage(e, t('invite.page.notFound'))));
  }, [code, t]);

  if (error) {
    return (
      <div className="page pt-16">
        <div className="card mx-auto max-w-md p-8 text-center" data-testid="invite-page">
          <p className="text-muted">{error}</p>
          <Link to="/" className="btn-line mt-5">{t('invite.page.home')}</Link>
        </div>
      </div>
    );
  }
  if (!info) return <BlockLoader className="pt-24" label={t('common.loading')} />;
  if (isAuthenticated) return <Navigate to="/" replace />;

  return (
    <div className="page pt-12">
      <div className="card mx-auto max-w-md p-7 text-center" data-testid="invite-page">
        <IoGift size={34} className="mx-auto text-pink-text" />
        <h1 className="mt-3 text-2xl font-black">{info.nickname ? t('invite.page.title', { nickname: info.nickname }) : t('invite.page.titleNoName')}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{t('invite.page.lead', { bonus: info.bonus })}</p>
        <BetaLoginButton to="/" className="mt-6" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link to="/signup" className="btn-pink" data-testid="invite-signup">{t('invite.page.signup')}</Link>
          <Link to="/login" className="btn-line">{t('invite.page.login')}</Link>
        </div>
        <p className="mt-4 text-xs text-faint">{t('invite.page.saved')}</p>
      </div>
    </div>
  );
}

export default InvitePage;
