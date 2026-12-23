import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Trans, useTranslation } from 'react-i18next';
import BetaLoginButton, { useBetaOpen } from '../components/common/BetaLoginButton';
import NightSplit from '../components/common/NightSplit';
import useAuthStore from '../store/authStore';

const LINK = 'text-lamp-text underline decoration-lamp-text/40 underline-offset-4 hover:decoration-current';

/** 로그인·가입 틀: 베타 동안은 "베타로 바로 시작"이 먼저, 이메일은 그 아래 */
function AuthShell({ title, sub, children, footer, to }) {
  const { t } = useTranslation();
  const beta = useBetaOpen();
  return (
    <NightSplit>
      <h1 className="h-page">{title}</h1>
      <p className="mt-3 text-muted">{sub}</p>
      <BetaLoginButton to={to} className="mt-9" />
      <div className={beta ? 'mt-10 border-t border-line pt-8' : 'mt-9'}>
        {beta && <p className="mb-6 text-[15px] text-muted">{t('auth.orEmail')}</p>}
        {children(beta ? 'btn-line w-full' : 'btn-main w-full')}
      </div>
      <p className="mt-7 text-[15px] text-muted">{footer}</p>
    </NightSplit>
  );
}

/** 이름표 + 입력 + 아래 작은 설명 */
function Field({ label, hint, ...rest }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input className="input" required {...rest} />
      {hint && <span className="mt-2 block text-[14px] text-faint">{hint}</span>}
    </label>
  );
}

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const type = (set) => (e) => { set(e.target.value); setError(null); };

  const submit = async (e) => {
    e.preventDefault();
    const result = await login(email.trim(), password);
    if (!result.success) return setError(result.error);
    toast.success(t('auth.welcome'));
    navigate(location.state?.from || '/', { replace: true });
    return undefined;
  };

  return (
    <AuthShell title={t('auth.loginTitle')} sub={t('auth.loginSub')} to={location.state?.from || '/create'}
      footer={<Trans i18nKey="auth.newHere" components={{ go: <Link to="/signup" state={location.state} className={LINK} /> }} />}>
      {(button) => (
        <form onSubmit={submit} className="space-y-6">
          <Field label={t('auth.email')} type="email" value={email} onChange={type(setEmail)} autoComplete="email" data-testid="login-email" />
          <Field label={t('auth.password')} type="password" value={password} onChange={type(setPassword)} autoComplete="current-password" data-testid="login-password" />
          {error && <p className="text-[15px] text-danger" role="alert">{error}</p>}
          <button type="submit" className={button} disabled={isLoading} data-testid="login-submit">{t('auth.login')}</button>
        </form>
      )}
    </AuthShell>
  );
}

export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { signup, login, isLoading } = useAuthStore();
  const [form, setForm] = useState({ email: '', nickname: '', password: '', confirm: '' });
  const [error, setError] = useState(null);
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setError(null); };

  const submit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return setError(t('auth.pwShort'));
    if (form.password !== form.confirm) return setError(t('auth.pwMismatch'));
    const result = await signup({ email: form.email.trim(), password: form.password, nickname: form.nickname.trim() });
    if (!result.success) return setError(result.error);
    await login(form.email.trim(), form.password);
    toast.success(t('auth.joined'));
    navigate(location.state?.from || '/shop', { replace: true });
    return undefined;
  };

  return (
    <AuthShell title={t('auth.signupTitle')} sub={t('auth.signupSub')} to={location.state?.from || '/create'}
      footer={<Trans i18nKey="auth.haveAccount" components={{ go: <Link to="/login" state={location.state} className={LINK} /> }} />}>
      {(button) => (
        <form onSubmit={submit} className="space-y-6">
          <Field label={t('auth.email')} type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          <Field label={t('auth.nickname')} hint={t('auth.nicknameHint')} value={form.nickname} onChange={set('nickname')} maxLength={20} autoComplete="nickname" />
          <Field label={t('auth.password')} hint={t('auth.pwHint')} type="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
          <Field label={t('auth.pwConfirm')} type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
          {error && <p className="text-[15px] text-danger" role="alert">{error}</p>}
          <button type="submit" className={button} disabled={isLoading}>{t('auth.join')}</button>
          <p className="text-[14px] leading-relaxed text-faint">
            <Trans i18nKey="auth.consent" components={{
              terms: <Link to="/terms" className="underline underline-offset-4 hover:text-ink" />,
              privacy: <Link to="/privacy" className="underline underline-offset-4 hover:text-ink" />,
            }} />
          </p>
        </form>
      )}
    </AuthShell>
  );
}
