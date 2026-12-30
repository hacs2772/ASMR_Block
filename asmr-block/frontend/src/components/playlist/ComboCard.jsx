import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, playlistApi } from '../../api/api';
import useGoLogin from '../../hooks/useGoLogin';
import { formatLength, keepFacts, listenLabel } from '../../lib/blocks';
import useAuthStore from '../../store/authStore';
import Bench from '../brand/Bench';
import { useBuy } from '../coin/BuyModal';
import useHiddenStore from '../../store/hiddenStore';

/** 조합 카드: 상자 없이 나무판 한 장 + 아래 이름표. 누르면 듣기, (남의 조합이면) 한 번에 담기. 내 조합 화면은 status·actions를 바꿔 씀 */
function ComboCard({ combo, showOwner = true, status, actions, testId }) {
  const { t } = useTranslation();
  const hidden = useHiddenStore((s) => s.ids.includes(combo.owner?.id));
  if (hidden) return null;
  const meta = [
    t('common.loop', { length: formatLength(combo.totalDuration) }),
    combo.listenMinutes > 0 ? t('common.repeat', { time: listenLabel(combo.listenMinutes) }) : null,
  ].filter(Boolean).map(keepFacts).join(', ');
  const heard = [
    combo.collect?.collectCount > 0 ? t('combo.collectors', { count: combo.collect.collectCount }) : null,
    combo.recentPlays ? t('combo.weekPlays', { count: combo.recentPlays }) : null,
  ].filter(Boolean);

  return (
    <article data-testid={testId || `combo-${combo.id}`}>
      <Link to={`/listen/${combo.id}`} className="lightable bench-card" aria-label={t('combo.listenTo', { title: combo.title })}>
        <Bench combo={combo} u={24} glow style={{ '--s': 1.5, '--h': 7.4 }} />
      </Link>
      <div className="mt-4 flex flex-wrap items-start gap-x-5 gap-y-1">
        <div className="min-w-[190px] flex-1">
          <Link to={`/listen/${combo.id}`} className="line-clamp-2 text-[19px] font-medium leading-snug hover:text-lamp-text">{combo.title}</Link>
          <p className="mt-1 text-[15px] text-muted">{meta}{showOwner && combo.owner?.nickname ? <>, <span className="inline-block max-w-full truncate align-bottom">@{combo.owner.nickname}</span></> : ''}</p>
          {(status || heard.length > 0) && <p className="mt-0.5 text-[14px] text-faint">{status || heard.join(', ')}</p>}
        </div>
        {actions || <CollectComboButton combo={combo} className="mt-0.5 shrink-0" />}
      </div>
    </article>
  );
}

/** 조합 한 번에 담기 버튼 (앱 CollectButton과 같은 규칙) */
export function CollectComboButton({ combo, className = '' }) {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuthStore();
  const goLogin = useGoLogin();
  const [copyId, setCopyId] = useState(combo.collect?.collectedId ?? null);
  const [busy, setBusy] = useState(false);

  if (!isAuthenticated) {
    return <button type="button" className={`btn-line btn-sm ${className}`} onClick={goLogin}>{t('combo.collect')}</button>;
  }
  if (user && combo.owner?.id === user.id) return <span className={`text-[15px] text-faint ${className}`}>{t('combo.mine')}</span>;
  if (copyId) {
    return (
      <Link to={`/listen/${copyId}`} className={`btn-text ${className}`} data-testid={`combo-collected-${combo.id}`}><span>{t('combo.inMine')}</span></Link>
    );
  }
  // 아직 없는 유료 블록이 있으면: 그 블록들을 코인으로 한 번에 사고 담기 (확인 창)
  if (combo.collect?.lockedCount > 0) {
    const buy = () => useBuy.getState().open({
      kind: 'combo', title: combo.title, price: combo.collect.lockedPrice, blocks: combo.collect.lockedCount,
      run: (price) => playlistApi.collect(combo.id, true, price),
      reload: async () => {
        const { collect: now } = await playlistApi.get(combo.id);
        return { price: now.lockedPrice, blocks: now.lockedCount };
      },
      onDone: (copy) => {
        setCopyId(copy.id);
        toast.success(t('coin.comboBought'));
      },
    });
    return (
      <button type="button" className={`btn-line btn-sm ${className}`} onClick={buy} data-testid={`combo-buy-${combo.id}`}>{t('coin.comboBuy', { count: combo.collect.lockedPrice })}</button>
    );
  }
  const collect = async () => {
    setBusy(true);
    try {
      const copy = await playlistApi.collect(combo.id);
      setCopyId(copy.id);
      toast.success(t('combo.collected'));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" className={`btn-line btn-sm ${className}`} onClick={collect} disabled={busy} data-testid={`combo-collect-${combo.id}`}>{t('combo.collect')}</button>
  );
}

export default ComboCard;
