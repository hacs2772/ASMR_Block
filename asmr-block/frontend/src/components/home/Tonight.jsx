import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, tonightApi } from '../../api/api';
import authApi from '../../api/authApi';
import useAuthStore from '../../store/authStore';
import { tonightDoneMessage, tonightExamples } from '../../lib/tonight';
import ListenTime from '../common/ListenTime';

/**
 * 오늘 밤 조합: "어떤 밤이 좋아요?" 한 줄 → AI(켜져 있으면)나 낱말로 트리거를 골라 두 줄 조합을 쌓고 듣기 화면으로.
 * 한 줄 없이 "내 취향대로"도 됨 (담은 블록·들은 기록). 로그인 안 했으면 베타 손님으로 먼저 (QuickStart와 같은 흐름)
 */
function Tonight({ className = '' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const betaLogin = useAuthStore((s) => s.betaLogin);
  const [info, setInfo] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [listen, setListen] = useState(60);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    tonightApi.info().then(setInfo).catch(() => setInfo({ ai: false, maxPromptLength: 80 }));
  }, [isAuthenticated]);

  const max = info?.maxPromptLength || 80;

  const make = async (withPrompt) => {
    if (busy) return;
    setBusy(withPrompt ? 'prompt' : 'taste');
    try {
      if (!useAuthStore.getState().isAuthenticated) {
        const beta = await authApi.betaStatus().then((r) => !!r.data?.quickLogin).catch(() => false);
        if (!beta) {
          toast.info(t('quick.loginFirst'));
          navigate('/login', { state: { from: '/' } });
          return;
        }
        const result = await betaLogin();
        if (!result.success) {
          toast.error(result.error);
          return;
        }
      }
      const result = await tonightApi.make(withPrompt ? prompt.trim() : '', listen);
      toast.success(tonightDoneMessage(result));
      navigate(`/listen/${result.playlist.id}`);
    } catch (e) {
      toast.error(errorMessage(e, t('tonight.failed')));
    } finally {
      setBusy(null);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (prompt.trim()) make(true);
  };

  return (
    <section className={`page ${className}`} data-testid="tonight">
      <h2 className="h-section">{t('tonight.title')}</h2>
      <p className="mt-3 max-w-[34em] text-muted">{info?.ai ? t('tonight.leadAi') : t('tonight.lead')}</p>

      {/* 한 줄 쓰기: 상자 없이 밑줄 하나, 쓰는 동안 불빛 */}
      <form onSubmit={submit} className="line-input line-ask mt-7 sm:mt-9 sm:flex sm:items-end sm:gap-4">
        <label htmlFor="tonight-prompt" className="sr-only">{t('tonight.inputLabel')}</label>
        <input id="tonight-prompt" type="text" value={prompt} maxLength={max} autoComplete="off"
          onChange={(e) => setPrompt(e.target.value)} placeholder={t('tonight.placeholder')}
          className="min-w-0 flex-1" data-testid="tonight-input" />
        <button type="submit" className="btn-main shrink-0 max-sm:mt-5 sm:mb-2.5" disabled={!prompt.trim() || !!busy} data-testid="tonight-go">
          {busy === 'prompt' ? t('tonight.building') : t('tonight.go')}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-x-7 gap-y-0" aria-label={t('tonight.examplesLabel')}>
        {tonightExamples().map((ex) => (
          <button key={ex} type="button" onClick={() => setPrompt(ex.slice(0, max))}
            className="min-h-[40px] text-left text-[15px] text-faint transition-colors hover:text-ink" data-testid="tonight-example">{ex}</button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-3">
        <ListenTime value={listen} onChange={setListen} />
        <button type="button" className="btn-text sm:ml-auto" onClick={() => make(false)} disabled={!!busy} data-testid="tonight-taste">
          <span>{busy === 'taste' ? t('tonight.building') : t('tonight.taste')}</span>
        </button>
      </div>

      <p className="mt-3 text-[14px] text-faint">
        {info?.ai
          ? (info.aiLeftToday != null ? t('tonight.aiNoteLeft', { count: info.aiLeftToday }) : t('tonight.aiNote'))
          : t('tonight.wordsNote')}
        {!isAuthenticated && <> {t('quick.guestNote')}</>}
      </p>
    </section>
  );
}

export default Tonight;
