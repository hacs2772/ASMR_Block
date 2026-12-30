import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, playlistApi, tingleApi } from '../api/api';
import authApi from '../api/authApi';
import BlockLoader from '../components/brand/BlockLoader';
import TestBench, { ResultBench } from '../components/tingle/TestBench';
import { usePreviewStore } from '../hooks/usePreview';
import { categoryName, shortName, unbroken } from '../lib/blocks';
import { shareLink, shareLinks } from '../lib/share';
import {
  answerList, joinNames, okayCodes, parseResult, resultCodes, SCORE, TEST_SECONDS, testMinutes, typeName,
} from '../lib/tingle';
import useLangChange from '../locales/useLangChange';
import useAuthStore from '../store/authStore';

/**
 * 팅글 찾기 테스트 (V26): 트리거 묶음마다 블록 하나를 10초씩 들어 보고 팅글 와요 / 괜찮아요 / 별로예요
 * → 나의 팅글 유형 + 이걸로 바로 듣기(첫 조합 바로 만들기) + 결과 공유(/s/t?r=).
 * 친구가 공유한 결과로 오면(?r=rain,tap) 친구 결과를 먼저 보여 줌. 로그인했으면 답을 내 취향에 저장
 */
function TingleTestPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const friend = useMemo(() => parseResult(params.get('r')), [params]);
  const { isAuthenticated, betaLogin } = useAuthStore();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [step, setStep] = useState(-1); // -1 = 처음 화면, 0..n-1 = 듣는 중, n = 결과
  const [answers, setAnswers] = useState({});
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const audioRef = useRef(null);

  const load = useCallback(() => {
    tingleApi.test().then((list) => { setItems(list || []); setError(null); })
      .catch((e) => { setItems((prev) => prev || []); setError(errorMessage(e, t('tingleTest.failed'))); });
  }, [t]);
  useEffect(() => { load(); }, [load]);
  useLangChange(load);

  useEffect(() => {
    document.title = `${t('tingleTest.title')} · ASMR Block`;
    return () => { document.title = 'ASMR Block'; };
  }, [t]);

  // 화면을 떠나면 멈춤
  useEffect(() => () => audioRef.current?.pause(), []);

  const list = items || [];
  const total = list.length;
  const byCode = useMemo(() => Object.fromEntries(list.map((i) => [i.code, i])), [list]);
  const nameOf = (code) => unbroken(categoryName(code, byCode[code]?.name || ''));

  const play = (index) => {
    const a = audioRef.current;
    const item = list[index];
    if (!a || !item) return;
    usePreviewStore.getState().stop();
    setProgress(0);
    a.src = item.block.previewUrl;
    a.currentTime = 0;
    a.play().catch(() => setPlaying(false));
  };

  const onTime = (e) => {
    const a = e.currentTarget;
    const p = Math.min(1, a.currentTime / TEST_SECONDS);
    setProgress(p);
    if (p >= 1) a.pause();
  };

  const start = () => {
    setAnswers({});
    setSaved(false);
    setStep(0);
    play(0);
  };

  const finish = async (final) => {
    audioRef.current?.pause();
    if (!Object.keys(final).length) {
      setStep(-1);
      return;
    }
    setStep(total);
    if (useAuthStore.getState().isAuthenticated) {
      try {
        await tingleApi.saveTest(answerList(list, final));
        setSaved(true);
      } catch {
        // 저장이 안 돼도 결과는 보여 줌
      }
    }
  };

  const answer = (score) => {
    const item = list[step];
    if (!item) return;
    const next = { ...answers, [item.code]: score };
    setAnswers(next);
    if (step + 1 < total) {
      setStep(step + 1);
      play(step + 1);
    } else {
      finish(next);
    }
  };

  const codes = step >= total && total > 0 ? resultCodes(list, answers) : [];
  const names = joinNames(codes.map(nameOf));
  const type = codes.length ? typeName(codes[0], nameOf(codes[0])) : '';

  // 이걸로 바로 듣기: 로그인 안 했으면 베타 손님으로 먼저 → 답 저장 → 첫 조합 바로 만들기 → 듣기 화면
  const listen = async () => {
    if (!codes.length || busy) return;
    setBusy(true);
    try {
      if (!useAuthStore.getState().isAuthenticated) {
        const beta = await authApi.betaStatus().then((r) => !!r.data?.quickLogin).catch(() => false);
        if (!beta) {
          toast.info(t('quick.loginFirst'));
          navigate('/login', { state: { from: '/tingle-test' } });
          return;
        }
        const result = await betaLogin();
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        await tingleApi.saveTest(answerList(list, answers)).then(() => setSaved(true)).catch(() => {});
      }
      const title = i18n.language === 'en' ? t('quick.comboTitle', { names: codes.map((c) => shortName(nameOf(c))).join(', ') }).slice(0, 100) : undefined;
      const combo = await playlistApi.quickStart(codes, 60, title);
      toast.success(t('quick.done'));
      navigate(`/listen/${combo.id}`);
    } catch (e) {
      toast.error(errorMessage(e, t('quick.failed')));
    } finally {
      setBusy(false);
    }
  };

  const share = () => shareLink(t('tingleTest.shareTitle', { type }), shareLinks.tingle(codes), t('tingleTest.shareText', { names }));

  const audio = (
    <audio ref={audioRef} preload="auto" onTimeUpdate={onTime} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onEnded={() => { setPlaying(false); setProgress(1); }} data-testid="tingle-audio" />
  );

  if (!items) return <BlockLoader className="pt-24" label={t('tingleTest.loading')} />;

  // ---------- 듣는 중 ----------
  if (step >= 0 && step < total) {
    const item = list[step];
    return (
      <div className="pt-6 sm:pt-10" data-testid="tingle-step">
        <div className="page flex items-center justify-between">
          <span className="text-muted" data-testid="tingle-count">{t('tingleTest.step', { n: step + 1, total })}</span>
          <button type="button" className="min-h-[44px] text-[15px] text-faint hover:text-ink" onClick={() => finish(answers)} data-testid="tingle-stop">{t('tingleTest.stop')}</button>
        </div>
        <TestBench items={list} step={step} answers={answers} playing={playing} />
        <div className="page mt-8 text-center">
          <h1 className="h-page" data-testid="tingle-name">{nameOf(item.code)}</h1>
          <p className="mx-auto mt-2 max-w-[30em] truncate text-[15px] text-faint">
            {item.block.title}{item.block.uploader?.nickname ? `, @${item.block.uploader.nickname}` : ''}
          </p>
          <div className="mx-auto mt-7 flex max-w-[420px] items-center gap-5">
            <div className="bar flex-1"><div className="transition-[width] duration-200" style={{ width: `${progress * 100}%` }} /></div>
            <button type="button" className="min-h-[44px] text-[15px] text-muted hover:text-ink" onClick={() => play(step)}>{t('tingleTest.replay')}</button>
          </div>
          <div className="mx-auto mt-6 grid max-w-[560px] grid-cols-3 gap-2.5">
            <button type="button" className="btn-main px-2" onClick={() => answer(SCORE.YES)} data-testid="tingle-yes">{t('tingleTest.yes')}</button>
            <button type="button" className="btn-line px-2" onClick={() => answer(SCORE.OKAY)} data-testid="tingle-okay">{t('tingleTest.okay')}</button>
            <button type="button" className="btn-line px-2" onClick={() => answer(SCORE.NO)} data-testid="tingle-no">{t('tingleTest.no')}</button>
          </div>
        </div>
        {audio}
      </div>
    );
  }

  // ---------- 결과 ----------
  if (step >= total && total > 0) {
    const okay = okayCodes(list, answers);
    const retry = <button type="button" className="btn-text" onClick={start} data-testid="tingle-retry"><span>{t('tingleTest.retry')}</span></button>;
    return (
      <div className="pt-10 sm:pt-16">
        {codes.length ? (
          <div data-testid="tingle-result">
            <div className="page">
              <h1 className="h-page" data-testid="tingle-type">{type}</h1>
              <p className="mt-3 text-[18px] text-muted" data-testid="tingle-likes">{t('tingleTest.likes', { names })}</p>
            </div>
            <ResultBench items={codes.map((c) => byCode[c])} className="mt-4" />
            <div className="page mt-8">
              <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
                <button type="button" className="btn-main w-full sm:w-auto" onClick={listen} disabled={busy} data-testid="tingle-listen">{busy ? t('tingleTest.building') : t('tingleTest.listen')}</button>
                <button type="button" className="btn-text" onClick={share} data-testid="tingle-share"><span>{t('tingleTest.share')}</span></button>
                {retry}
              </div>
              <p className="mt-6 text-[14px] leading-relaxed text-faint">
                {okay.length > 0 && <>{t('tingleTest.alsoOkay', { names: joinNames(okay.map(nameOf)) })}<br /></>}
                <span data-testid="tingle-saved">{saved ? t('tingleTest.saved') : !isAuthenticated ? t('tingleTest.guestNote') : ''}</span>
              </p>
            </div>
          </div>
        ) : (
          <div className="page" data-testid="tingle-none">
            <h1 className="h-page">{t('tingleTest.noneTitle')}</h1>
            <p className="mt-4 text-muted">{t('tingleTest.noneLead')}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
              <Link to="/shop" className="btn-main">{t('tingleTest.toShop')}</Link>
              {retry}
            </div>
          </div>
        )}
        {audio}
      </div>
    );
  }

  // ---------- 처음 화면 (친구 결과로 왔으면 그것 먼저) ----------
  const friendItems = friend.map((c) => byCode[c]).filter(Boolean);
  const begin = (
    <div className="page mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
      <button type="button" className="btn-main w-full sm:w-auto" onClick={start} disabled={total === 0} data-testid="tingle-start">{t('tingleTest.start')}</button>
      {total > 0 && <p className="text-[15px] text-faint">{t('tingleTest.meta', { n: total, min: testMinutes(total) })}<br className="sm:hidden" /><span className="hidden sm:inline">, </span>{t('tingleTest.headphones')}</p>}
    </div>
  );
  return (
    <div className="pt-10 sm:pt-16">
      {friendItems.length > 0 && (
        <div className="mb-10" data-testid="tingle-friend">
          <div className="page">
            <p className="h-section">{t('tingleTest.friendTitle', { names: joinNames(friendItems.map((i) => nameOf(i.code))) })}</p>
            <p className="mt-3 text-muted">{t('tingleTest.friendLead')}</p>
          </div>
          <ResultBench items={friendItems} className="mt-3" />
        </div>
      )}
      <div data-testid="tingle-intro">
        <div className="page">
          <h1 className={friendItems.length ? 'h-section' : 'h-page'}>{t('tingleTest.title')}</h1>
          <p className="mt-4 max-w-[36em] text-muted">{t('tingleTest.lead')}</p>
          {error && <p className="mt-4 text-warn">{error}</p>}
          {!error && total === 0 && <p className="mt-4 text-muted">{t('tingleTest.empty')}</p>}
        </div>
        {friendItems.length > 0 ? begin : <>{total > 0 && <div className="mt-3"><TestBench items={list} step={-1} answers={answers} /></div>}{begin}</>}
      </div>
      {audio}
    </div>
  );
}

export default TingleTestPage;
