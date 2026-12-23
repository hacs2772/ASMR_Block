import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { catalogApi, errorMessage, requestApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import BetaLoginButton from '../components/common/BetaLoginButton';
import TriggerChip from '../components/common/TriggerChip';
import RequestCard from '../components/request/RequestCard';
import { categoryLabel } from '../lib/blocks';
import useAuthStore from '../store/authStore';

const SORTS = ['popular', 'latest', 'answered'];
const MAX_LENGTH = 60;

/**
 * "이런 소리 들려주세요" 요청판 (/requests): 한 줄로 요청 → 같은 걸 원하면 "나도" → 크리에이터가 녹음해서 올리면
 * "나도"를 누른 사람에게 알림. 보기는 누구나, 올리기는 로그인
 */
function RequestsPage() {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [sort, setSort] = useState('popular');
  const [list, setList] = useState(null);
  const [groups, setGroups] = useState([]);
  const [text, setText] = useState('');
  const [groupId, setGroupId] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => { catalogApi.categories().then(setGroups).catch(() => setGroups([])); }, []);
  const load = useCallback(async (page) => {
    const data = await requestApi.list(sort, page);
    setList((prev) => ({
      items: page === 0 ? data.content : [...(prev?.items || []), ...data.content],
      page,
      hasNext: data.pageInfo?.hasNext,
    }));
  }, [sort]);
  useEffect(() => {
    setList(null);
    load(0).catch(() => setList({ items: [], page: 0, hasNext: false }));
  }, [load]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const res = await requestApi.create(text.trim(), groupId);
      toast.success(res.message);
      setText('');
      setGroupId(null);
      // 올린 요청을 맨 위에 (같은 요청이면 그 요청을 위로)
      setList((prev) => ({ ...(prev || { page: 0, hasNext: false }),
        items: [res.data, ...(prev?.items || []).filter((x) => x.id !== res.data.id)] }));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
    return undefined;
  };

  const update = (r) => setList((prev) => ({ ...prev, items: prev.items.map((x) => (x.id === r.id ? r : x)) }));
  const drop = (id) => setList((prev) => ({ ...prev, items: prev.items.filter((x) => x.id !== id) }));

  return (
    <div className="page pt-10 sm:pt-16" data-testid="requests-page">
      <h1 className="h-page">{t('requests.title')}</h1>
      <p className="mt-4 max-w-[38em] text-muted">{t('requests.lead')}</p>

      {isAuthenticated ? (
        <form onSubmit={send} className="mt-9 grid max-w-[860px] gap-x-6 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="line-input">
            <input className="w-full" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_LENGTH}
              placeholder={t('requests.placeholder')} aria-label={t('requests.inputLabel')} data-testid="request-input" />
          </div>
          {/* 트리거 버튼이 오기 전에도 그 자리만큼 비워 둠 (아래 요청 목록이 밀리지 않게) */}
          <div className="mt-5 min-h-[122px] sm:col-span-2 sm:row-start-2 sm:min-h-[134px]">
            {groups.length > 0 && (
              <div className="chip-row" role="group" aria-label={t('requests.trigger')}>
                {groups.map((g) => (
                  <TriggerChip key={g.id} color={g.color} on={groupId === g.id} onClick={() => setGroupId(groupId === g.id ? null : g.id)}
                    data-testid={`request-group-${g.code}`}>{categoryLabel(g)}</TriggerChip>
                ))}
              </div>
            )}
            <p className="mt-4 text-[14px] text-faint">{t('requests.rules')}</p>
          </div>
          <button type="submit" className="btn-main mt-5 sm:col-start-2 sm:row-start-1 sm:mb-3 sm:mt-0 sm:self-end" disabled={sending || text.trim().length < 2} data-testid="request-submit">
            {sending ? t('common.sending') : t('requests.submit')}
          </button>
        </form>
      ) : (
        <div className="mt-8 max-w-[420px]">
          <p className="text-[15px] text-muted">{t('requests.loginToPost')}</p>
          <BetaLoginButton className="mt-4" />
          <Link to="/login" state={{ from: '/requests' }} className="btn-text mt-2"><span>{t('requests.login')}</span></Link>
        </div>
      )}

      <div className="tabs no-bar mt-14 overflow-x-auto" role="tablist">
        {SORTS.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={sort === s} className="tab"
            onClick={() => setSort(s)} data-testid={`requests-sort-${s}`}>{t(`requests.sort.${s}`)}</button>
        ))}
      </div>
      <div className="mt-5 max-w-[860px]" data-testid="requests-list">
        {list === null ? <BlockLoader small label={t('common.loading')} /> : list.items.length === 0 ? (
          <p className="border-t border-line pt-6 text-muted">{sort === 'answered' ? t('requests.emptyAnswered') : t('requests.empty')}</p>
        ) : <div className="rows">{list.items.map((r) => <RequestCard key={r.id} request={r} onChange={update} onDelete={drop} />)}</div>}
      </div>
      {list?.hasNext && <button type="button" className="btn-line mt-7" onClick={() => load(list.page + 1)}>{t('common.more')}</button>}
    </div>
  );
}

export default RequestsPage;
