import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IoCloudUpload, IoHandLeftOutline } from 'react-icons/io5';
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
    <section className={`card p-5 ${className}`} data-testid="wanted-sounds">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-extrabold">{t('requests.sellTitle')}</h2>
        <Link to="/requests" className="text-xs font-bold text-pink-text hover:underline">{t('requests.sellAll')}</Link>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted">{t('requests.sellHint')}</p>
      {list.length === 0 ? (
        <p className="mt-3 text-sm text-faint">{t('requests.sellEmpty')}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {list.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{r.text}</p>
                <p className="flex items-center gap-1 text-xs text-faint"><IoHandLeftOutline size={11} /> {t('requests.wants', { count: r.votes })}</p>
              </div>
              <Link to={`/sell?request=${r.id}`} className="btn-line btn-sm shrink-0" data-testid={`wanted-record-${r.id}`}>
                <IoCloudUpload size={13} /> {t('requests.recordShort')}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default WantedSounds;
