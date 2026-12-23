import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import authApi from '../../api/authApi';
import useAuthStore from '../../store/authStore';

const LAST_ANSWER = 'asmr.beta';
let betaOpen = null; // 서버에 한 번만 물어봄

/**
 * 지난번 대답 (처음 온 사람은 베타 기간이라고 봄). 대답을 기다렸다가 그리면 버튼이 뒤늦게 끼어들어서 아래 입력 칸이 밀림
 */
function lastAnswer() {
  try { return localStorage.getItem(LAST_ANSWER) !== 'closed'; } catch { return true; }
}

/** 지금 "베타로 바로 시작"이 열려 있는지 */
export function useBetaOpen() {
  const [open, setOpen] = useState(() => betaOpen ?? lastAnswer());
  useEffect(() => {
    if (betaOpen !== null) return;
    authApi.betaStatus().then((r) => {
      betaOpen = !!r.data?.quickLogin;
      setOpen(betaOpen);
      try { localStorage.setItem(LAST_ANSWER, betaOpen ? 'open' : 'closed'); } catch { /* 저장소를 못 써도 괜찮음 */ }
    }).catch(() => setOpen(false));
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
