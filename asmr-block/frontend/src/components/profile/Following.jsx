import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, followApi } from '../../api/api';

/**
 * 내 정보: 팔로우한 크리에이터 (V26) — @닉네임(누르면 크리에이터 페이지) · 블록 수 + 그만두기.
 * 새 블록이 승인되면 알림함으로 (앱 components/profile/Following.tsx와 같음)
 */
function Following({ className = '' }) {
  const { t } = useTranslation();
  const [list, setList] = useState(null);
  useEffect(() => { followApi.list().then(setList).catch(() => setList([])); }, []);

  const unfollow = async (id) => {
    try {
      await followApi.unfollow(id);
      setList((l) => l.filter((c) => c.id !== id));
      toast.success(t('follow.unfollowed'));
    } catch (e) {
      toast.error(errorMessage(e, t('follow.failed')));
    }
  };

  if (!list) return null;
  return (
    <div className={`card p-5 ${className}`} data-testid="following">
      <p className="font-extrabold">{t('follow.listTitle')}</p>
      {list.length === 0 ? (
        <p className="mt-1 text-xs leading-relaxed text-muted">{t('follow.listEmpty')}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {list.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <Link to={`/creator/${c.id}`} className="min-w-0 flex-1 truncate text-sm font-bold hover:text-pink-text">
                @{c.nickname} <span className="ml-1 text-xs font-normal text-faint">{t('follow.blocks', { count: c.blockCount })}</span>
              </Link>
              <button type="button" className="btn-line btn-sm" onClick={() => unfollow(c.id)}
                aria-label={t('follow.unfollowA11y', { name: c.nickname })} data-testid={`unfollow-${c.id}`}>{t('follow.unfollow')}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default Following;
