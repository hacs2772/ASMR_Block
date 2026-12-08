import React, { useCallback, useEffect, useState } from 'react';
import { IoGift, IoShareSocial } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, inviteApi } from '../../api/api';
import { shareLink, shareLinks } from '../../lib/share';
import useWalletStore from '../../store/walletStore';

/**
 * 내 정보 "친구 초대" (V24): 내 초대 링크 보내기 · 초대한 친구 수, 환영 코인 안내,
 * 가입하고 며칠 안이면 친구에게 받은 코드 넣기. (앱 components/profile/InviteCard.tsx와 같음)
 */
function InviteCard({ className = '' }) {
  const { t } = useTranslation();
  const [invite, setInvite] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => inviteApi.mine().then(setInvite).catch(() => setInvite(null)), []);
  useEffect(() => { load(); }, [load]);
  if (!invite) return null;

  const link = shareLinks.invite(invite.code);
  const send = () => shareLink(t('invite.shareTitle'), link, t('invite.shareText', { bonus: invite.bonus }));
  const redeem = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    try {
      const res = await inviteApi.redeem(code.trim());
      setInvite(res.data);
      setCode('');
      toast.success(res.message);
      useWalletStore.getState().load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`card p-5 ${className}`} data-testid="invite-card">
      <div className="flex items-center gap-3">
        <IoGift size={22} className="shrink-0 text-pink-text" />
        <p className="font-extrabold">{t('invite.title')}</p>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t('invite.lead', { bonus: invite.bonus })}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="min-w-[9.5rem] flex-1 truncate rounded-lg bg-night px-3 py-2 text-sm font-bold tracking-widest" data-testid="invite-code">{invite.code}</code>
        <button type="button" className="btn-pink btn-sm shrink-0" onClick={send} data-testid="invite-share">
          <IoShareSocial size={14} /> {t('invite.share')}
        </button>
      </div>
      <p className="mt-2 text-xs text-faint" data-testid="invite-status">
        {t('invite.status', { invited: invite.invited, rewarded: invite.rewarded, max: invite.max })}
      </p>
      {invite.welcomeBonus > 0 && (
        <p className="mt-3 rounded-xl bg-night px-3 py-2.5 text-xs leading-relaxed text-muted" data-testid="welcome-hint">
          {invite.welcomeReceived ? t('invite.welcomeDone') : t('invite.welcomeTodo', { bonus: invite.welcomeBonus })}
        </p>
      )}
      {invite.invitedBy && (
        <p className="mt-3 text-xs leading-relaxed text-muted" data-testid="invited-by">
          {t('invite.invitedBy', { nickname: invite.invitedBy.nickname ?? '' })}{' '}
          {invite.invitedBy.rewarded ? t('invite.invitedByDone') : t('invite.invitedByTodo')}
        </p>
      )}
      {invite.canRedeem && (
        <form onSubmit={redeem} className="mt-4 border-t border-line pt-4">
          <label className="block">
            <span className="label">{t('invite.enter')}</span>
            <div className="flex gap-2">
              <input className="input min-w-0 flex-1 uppercase" value={code} onChange={(e) => setCode(e.target.value)} maxLength={20}
                placeholder={t('invite.enterPh')} data-testid="invite-input" autoComplete="off" />
              <button type="submit" className="btn-line shrink-0" disabled={busy || !code.trim()} data-testid="invite-redeem">{t('invite.enterBtn')}</button>
            </div>
          </label>
          <p className="mt-1.5 text-[11px] text-faint">{t('invite.enterHint', { days: invite.redeemDays })}</p>
        </form>
      )}
    </section>
  );
}

export default InviteCard;
