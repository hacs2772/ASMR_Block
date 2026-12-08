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
    <div className="page max-w-3xl pt-10" data-testid="requests-page">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t('requests.title')}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t('requests.lead')}</p>

      {isAuthenticated ? (
        <form onSubmit={send} className="card mt-6 p-5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input min-w-0 flex-1" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_LENGTH}
              placeholder={t('requests.placeholder')} aria-label={t('requests.inputLabel')} data-testid="request-input" />
            <button type="submit" className="btn-pink shrink-0" disabled={sending || text.trim().length < 2} data-testid="request-submit">
              {sending ? t('common.sending') : t('requests.submit')}
            </button>
          </div>
          {groups.length > 0 && (
            <div className="mt-3">
              <p className="mb-2 text-xs font-bold text-muted">{t('requests.trigger')}</p>
              <div className="chip-row">
                {groups.map((g) => (
                  <TriggerChip key={g.id} small color={g.color} on={groupId === g.id} onClick={() => setGroupId(groupId === g.id ? null : g.id)}
                    data-testid={`request-group-${g.code}`}>{categoryLabel(g)}</TriggerChip>
                ))}
              </div>
            </div>
          )}
          <p className="mt-3 text-[11px] text-faint">{t('requests.rules')}</p>
        </form>
      ) : (
        <div className="card mt-6 p-5 text-center">
          <p className="text-sm text-muted">{t('requests.loginToPost')}</p>
          <BetaLoginButton className="mx-auto mt-4 max-w-sm" />
          <Link to="/login" className="btn-line btn-sm mt-3">{t('requests.login')}</Link>
        </div>
      )}

      <div className="chip-row mt-8" role="tablist">
        {SORTS.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={sort === s} className={`chip ${sort === s ? 'chip-on' : ''}`}
            onClick={() => setSort(s)} data-testid={`requests-sort-${s}`}>{t(`requests.sort.${s}`)}</button>
        ))}
      </div>
      <div className="mt-4 space-y-3" data-testid="requests-list">
        {list === null ? <BlockLoader small label={t('common.loading')} /> : list.items.length === 0 ? (
          <p className="card p-8 text-center text-sm text-muted">{sort === 'answered' ? t('requests.emptyAnswered') : t('requests.empty')}</p>
        ) : list.items.map((r) => <RequestCard key={r.id} request={r} onChange={update} onDelete={drop} />)}
      </div>
      {list?.hasNext && (
        <div className="mt-6 text-center">
          <button type="button" className="btn-line" onClick={() => load(list.page + 1)}>{t('common.more')}</button>
        </div>
      )}
    </div>
  );
}

export default RequestsPage;
