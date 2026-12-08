import { useEffect } from 'react';
import { toast } from 'react-toastify';
import { errorMessage, inviteApi } from '../../api/api';
import { clearPendingInvite, pendingInvite } from '../../lib/invite';
import useAuthStore from '../../store/authStore';
import useWalletStore from '../../store/walletStore';

/** 초대 링크로 와서 맡겨 둔 코드가 있으면, 로그인하자마자 한 번 넣어 줌 (화면에는 안 보임) */
function InviteRedeemer() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  useEffect(() => {
    if (!isAuthenticated) return;
    const code = pendingInvite();
    if (!code) return;
    clearPendingInvite();
    inviteApi.redeem(code)
      .then((res) => { toast.success(res.message); useWalletStore.getState().load?.(); })
      .catch((e) => {
        // 이미 넣었거나 내 코드면 조용히 넘어가지 않고 이유를 알려 줌
        if (e?.response?.status && e.response.status < 500) toast.info(errorMessage(e));
      });
  }, [isAuthenticated]);
  return null;
}

export default InviteRedeemer;
