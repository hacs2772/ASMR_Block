import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { requestApi } from '../../api/api';

/**
 * 판매 화면 "많이 원하는 소리": 요청판에서 "나도"가 많은 요청 몇 개 + 이 소리로 올리기(?request=id).
 * 요청이 없으면 요청판 링크만
 */
function WantedSounds({ className = '' }) {
  const { t } = useTranslation();
  const [list, setList] = useState(null);
  useEffect(() => { requestApi.list('popular', 0, 4).then((p) => setList(p.content)).catch(() => setList([])); }, []);
  if (list === null) return null;
  return (
    <section className={className} data-testid="wanted-sounds">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h2 className="h-section">{t('requests.sellTitle')}</h2>
        <Link to="/requests" className="btn-text"><span>{t('requests.sellAll')}</span></Link>
      </div>
      <p className="mt-3 max-w-[36em] text-muted">{t('requests.sellHint')}</p>
      {list.length === 0 ? <p className="mt-5 text-faint">{t('requests.sellEmpty')}</p> : (
        <ul className="rows mt-6">
          {list.map((r) => (
            <li key={r.id} className="flex items-center gap-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate">{r.text}</p>
                <p className="text-[15px] text-muted">{t('requests.wants', { count: r.votes })}</p>
              </div>
              <Link to={`/sell?request=${r.id}`} className="btn-line btn-sm shrink-0" data-testid={`wanted-record-${r.id}`}>{t('requests.recordShort')}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default WantedSounds;
