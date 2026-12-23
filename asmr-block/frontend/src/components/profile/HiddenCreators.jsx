import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, hiddenApi } from '../../api/api';
import useHiddenStore from '../../store/hiddenStore';
import Setting from './Setting';

/**
 * 내 정보: 숨긴 크리에이터 (V20): @닉네임(누르면 크리에이터 페이지) + 다시 보기. 아무도 안 숨겼으면 안 보임
 * (앱 components/profile/HiddenCreators.tsx와 같음)
 */
function HiddenCreators() {
  const { t } = useTranslation();
  const [list, setList] = useState(null);
  const removeHidden = useHiddenStore((s) => s.remove);
  useEffect(() => { hiddenApi.list().then(setList).catch(() => setList([])); }, []);

  const unhide = async (id) => {
    try {
      await hiddenApi.unhide(id);
      removeHidden(id);
      setList((l) => l.filter((c) => c.id !== id));
      toast.success(t('hide.undone'));
    } catch (e) {
      toast.error(errorMessage(e, t('hide.failed')));
    }
  };

  if (!list || list.length === 0) return null;
  return (
    <Setting title={t('hide.listTitle')} hint={t('hide.listNote')} testId="hidden-creators">
      <ul className="rows">
        {list.map((c) => (
          <li key={c.id} className="flex items-center gap-5 py-3">
            <Link to={`/creator/${c.id}`} className="min-w-0 flex-1 truncate hover:text-lamp-text">@{c.nickname}</Link>
            <button type="button" className="btn-text" onClick={() => unhide(c.id)} data-testid={`unhide-${c.id}`}><span>{t('hide.unhide')}</span></button>
          </li>
        ))}
      </ul>
    </Setting>
  );
}

export default HiddenCreators;
