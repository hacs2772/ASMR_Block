import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import useAuthStore from '../../store/authStore';
import { useNoFabOver } from '../common/Feedback';
import Setting from './Setting';

const LINK = 'underline underline-offset-4 hover:text-ink';

/** 베타 손님만 보이는 "내 계정으로 만들기": 이메일·비밀번호만 정하면 조합·블록·코인은 그대로 (앱 components/profile/ClaimAccount.tsx와 같음) */
function ClaimAccount({ open: startOpen = false }) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const claim = useAuthStore((s) => s.claim);
  const [open, setOpen] = useState(startOpen);
  const [form, setForm] = useState({ email: '', password: '', confirm: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const noFab = useNoFabOver('claim', open); // 휴대폰에서 의견 버튼이 비밀번호 칸을 덮지 않게
  if (!user?.guest) return null;

  const field = (key, type, autoComplete, hint) => (
    <label className="block">
      <span className="label">{t(`claim.${key}`)}</span>
      <input className="input" type={type} autoComplete={autoComplete} required value={form[key]} data-testid={`claim-${key}`}
        onChange={(e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setError(null); }} />
      {hint && <span className="mt-2 block text-[14px] text-faint">{hint}</span>}
    </label>
  );
  const submit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return setError(t('claim.short'));
    if (form.password !== form.confirm) return setError(t('claim.mismatch'));
    setBusy(true);
    const result = await claim(form.email.trim(), form.password);
    setBusy(false);
    if (!result.success) return setError(result.error);
    toast.success(t('claim.done'));
    return undefined;
  };

  return (
    <Setting title={t('claim.title')} hint={t('claim.lead')} testId="claim" id="claim">
      {!open ? <button type="button" className="btn-main" onClick={() => setOpen(true)} data-testid="claim-open">{t('claim.open')}</button> : (
        <form ref={noFab} onSubmit={submit} className="max-w-xl space-y-6">
          {field('email', 'email', 'email')}
          {field('password', 'password', 'new-password', t('claim.passwordHint'))}
          {field('confirm', 'password', 'new-password')}
          {error && <p className="text-[15px] text-danger" role="alert">{error}</p>}
          <button type="submit" className="btn-main" disabled={busy} data-testid="claim-submit">{t('claim.submit')}</button>
          <p className="text-[14px] leading-relaxed text-faint">
            <Trans i18nKey="auth.consent" components={{ terms: <Link to="/terms" className={LINK} />, privacy: <Link to="/privacy" className={LINK} /> }} />
          </p>
        </form>
      )}
    </Setting>
  );
}

export default ClaimAccount;
