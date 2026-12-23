import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { errorMessage, inviteApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import BetaLoginButton, { useBetaOpen } from '../components/common/BetaLoginButton';
import NightSplit from '../components/common/NightSplit';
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
  const beta = useBetaOpen();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    inviteApi.lookup(code).then((x) => { setInfo(x); savePendingInvite(x.code); })
      .catch((e) => setError(errorMessage(e, t('invite.page.notFound'))));
  }, [code, t]);

  if (error) {
    return (
      <div className="page pt-20 sm:pt-28" data-testid="invite-page">
        <h1 className="h-page">{error}</h1>
        <Link to="/" className="btn-text mt-5"><span>{t('invite.page.home')}</span></Link>
      </div>
    );
  }
  if (!info) return <BlockLoader className="pt-24" label={t('common.loading')} />;
  if (isAuthenticated) return <Navigate to="/" replace />;

  return (
    <NightSplit testId="invite-page">
      <h1 className="h-page">{info.nickname ? t('invite.page.title', { nickname: info.nickname }) : t('invite.page.titleNoName')}</h1>
      <p className="mt-4 text-muted">{t('invite.page.lead', { bonus: info.bonus })}</p>
      <BetaLoginButton to="/" className="mt-9" />
      <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2">
        <Link to="/signup" className={beta ? 'btn-line' : 'btn-main'} data-testid="invite-signup">{t('invite.page.signup')}</Link>
        <Link to="/login" className="btn-text"><span>{t('invite.page.login')}</span></Link>
      </div>
      <p className="mt-5 text-[14px] text-faint">{t('invite.page.saved')}</p>
    </NightSplit>
  );
}

export default InvitePage;
