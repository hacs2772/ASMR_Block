import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, followApi } from '../../api/api';
import Setting from './Setting';

/**
 * 내 정보: 팔로우한 크리에이터 (V26): @닉네임(누르면 크리에이터 페이지) · 블록 수 + 그만두기.
 * 새 블록이 승인되면 알림함으로 (앱 components/profile/Following.tsx와 같음)
 */
function Following() {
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
    <Setting title={t('follow.listTitle')} hint={list.length ? t('follow.listHint') : t('follow.listEmpty')} testId="following">
      {list.length > 0 && (
        <ul className="rows">
          {list.map((c) => (
            <li key={c.id} className="flex items-center gap-5 py-3">
              <Link to={`/creator/${c.id}`} className="min-w-0 flex-1 truncate hover:text-lamp-text">
                @{c.nickname} <span className="ml-1.5 text-[15px] text-faint">{t('follow.blocks', { count: c.blockCount })}</span>
              </Link>
              <button type="button" className="btn-text" onClick={() => unfollow(c.id)}
                aria-label={t('follow.unfollowA11y', { name: c.nickname })} data-testid={`unfollow-${c.id}`}><span>{t('follow.unfollow')}</span></button>
            </li>
          ))}
        </ul>
      )}
    </Setting>
  );
}

export default Following;
