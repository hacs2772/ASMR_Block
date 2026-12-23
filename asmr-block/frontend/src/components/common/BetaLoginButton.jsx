import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import authApi from '../../api/authApi';
import useAuthStore from '../../store/authStore';

let betaOpen = null; // 서버에 한 번만 물어봄

/** 지금 "베타로 바로 시작"이 열려 있는지 (null = 아직 모름) */
export function useBetaOpen() {
  const [open, setOpen] = useState(betaOpen);
  useEffect(() => {
    if (betaOpen !== null) return;
    authApi.betaStatus().then((r) => { betaOpen = !!r.data?.quickLogin; setOpen(betaOpen); }).catch(() => setOpen(false));
  }, []);
  return open;
}

/**
 * 베타 기간에만 보이는 "베타로 바로 시작" (가입 없이 손님 계정으로 바로 로그인).
 * 서버 설정 app.beta.quick-login=false 가 되면 저절로 사라짐
 */
function BetaLoginButton({ to, className = '' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { betaLogin, isLoading } = useAuthStore();
  const open = useBetaOpen();
  if (!open) return null;

  const start = async () => {
    const result = await betaLogin();
    if (!result.success) return toast.error(result.error);
    toast.success(t('beta.started'));
    if (to) navigate(to, { replace: true });
    return undefined;
  };

  return (
    <div className={className}>
      {/* 좁은 칸(영어)에서 "(no sign-\nup)"처럼 끊기지 않게: 덩어리째 다음 줄로 */}
      <button type="button" onClick={start} disabled={isLoading} data-testid="beta-login" className="btn-main w-full flex-wrap gap-x-2 gap-y-0 py-3">
        <span className="whitespace-nowrap">{t('beta.button')}</span>
        <span className="whitespace-nowrap text-[14px] font-medium opacity-75">{t('beta.noSignup')}</span>
      </button>
      <p className="mt-3 text-[14px] leading-relaxed text-faint">
        {t('beta.note')}{' '}
        <Trans i18nKey="beta.consent" components={{
          terms: <Link to="/terms" className="underline hover:text-ink" />,
          privacy: <Link to="/privacy" className="underline hover:text-ink" />,
        }} />
      </p>
    </div>
  );
}

export default BetaLoginButton;
