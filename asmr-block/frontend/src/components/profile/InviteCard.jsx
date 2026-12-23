import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, inviteApi } from '../../api/api';
import { shareLink, shareLinks } from '../../lib/share';
import useWalletStore from '../../store/walletStore';
import Setting from './Setting';

/**
 * 내 정보 "친구 초대" (V24): 내 초대 링크 보내기 · 초대한 친구 수, 환영 코인 안내,
 * 가입하고 며칠 안이면 친구에게 받은 코드 넣기. (앱 components/profile/InviteCard.tsx와 같음)
 */
function InviteCard() {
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
    <Setting title={t('invite.title')} hint={t('invite.lead', { bonus: invite.bonus })} testId="invite-card">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <span className="font-display text-[32px] leading-none tracking-[0.12em]" data-testid="invite-code">{invite.code}</span>
        <button type="button" className="btn-line" onClick={send} data-testid="invite-share">{t('invite.share')}</button>
      </div>
      <p className="mt-4 text-[15px] text-muted" data-testid="invite-status">
        {t('invite.status', { invited: invite.invited, rewarded: invite.rewarded, max: invite.max })}
      </p>
      {invite.welcomeBonus > 0 && (
        <p className="mt-1 text-[15px] text-muted" data-testid="welcome-hint">
          {invite.welcomeReceived ? t('invite.welcomeDone') : t('invite.welcomeTodo', { bonus: invite.welcomeBonus })}
        </p>
      )}
      {invite.invitedBy && (
        <p className="mt-1 text-[15px] text-muted" data-testid="invited-by">
          {t('invite.invitedBy', { nickname: invite.invitedBy.nickname ?? '' })}{' '}
          {invite.invitedBy.rewarded ? t('invite.invitedByDone') : t('invite.invitedByTodo')}
        </p>
      )}
      {invite.canRedeem && (
        <form onSubmit={redeem} className="mt-8 max-w-md">
          <label className="block">
            <span className="label">{t('invite.enter')}</span>
            <span className="flex gap-2.5">
              <input className="input min-w-0 flex-1 uppercase placeholder:normal-case" value={code} onChange={(e) => setCode(e.target.value)} maxLength={20}
                placeholder={t('invite.enterPh')} data-testid="invite-input" autoComplete="off" />
              <button type="submit" className="btn-line shrink-0" disabled={busy || !code.trim()} data-testid="invite-redeem">{t('invite.enterBtn')}</button>
            </span>
          </label>
          <p className="mt-2.5 text-[14px] text-faint">{t('invite.enterHint', { days: invite.redeemDays })}</p>
        </form>
      )}
    </Setting>
  );
}

export default InviteCard;
