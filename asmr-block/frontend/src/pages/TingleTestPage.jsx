import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { IoHeadset, IoPlay, IoRefresh, IoShareSocial } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, playlistApi, tingleApi } from '../api/api';
import authApi from '../api/authApi';
import Brick from '../components/brand/Brick';
import BlockLoader from '../components/brand/BlockLoader';
import { usePreviewStore } from '../hooks/usePreview';
import { categoryName, iconOf } from '../lib/blocks';
import { shareLink, shareLinks } from '../lib/share';
import {
  answerList, joinNames, okayCodes, parseResult, resultCodes, SCORE, TEST_SECONDS, testMinutes, typeName,
} from '../lib/tingle';
import useLangChange from '../locales/useLangChange';
import useAuthStore from '../store/authStore';

const TOWER = [200, 160, 124];

/** 결과 블록 탑: 첫째(가장 팅글 오는) 트리거가 맨 아래 가장 넓게 (공유 카드 그림과 같은 모양) */
function BrickTower({ items, small }) {
  const scale = small ? 0.62 : 1;
  return (
    <div className="flex flex-col-reverse items-center" aria-hidden="true">
      {items.map((it, i) => (
        <Brick key={it.code} color={it.color} width={Math.round(TOWER[i] * scale)} height={Math.round(54 * scale)}
          icon={iconOf(it)} className="-mt-px" />
      ))}
    </div>
  );
}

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
  const nameOf = (code) => categoryName(code, byCode[code]?.name || '');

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
      const title = i18n.language === 'en' ? t('quick.comboTitle', { names: codes.map(nameOf).join(' · ') }).slice(0, 100) : undefined;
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
      <div className="page pb-20 pt-8">
        <div className="card mx-auto max-w-lg p-5 sm:p-7" data-testid="tingle-step">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-muted" data-testid="tingle-count">{t('tingleTest.step', { n: step + 1, total })}</span>
            <div className="flex flex-1 gap-1" aria-hidden="true">
              {list.map((it, i) => (
                <span key={it.code} className={`h-1.5 flex-1 rounded-full ${i === step ? 'bg-pink' : 'bg-line'}`}
                  style={i < step ? { background: it.color } : undefined} />
              ))}
            </div>
            <button type="button" className="text-xs text-faint underline hover:text-ink" onClick={() => finish(answers)} data-testid="tingle-stop">
              {t('tingleTest.stop')}
            </button>
          </div>

          <div className="mt-8 flex flex-col items-center text-center">
            <Brick color={item.color} width={220} height={76} icon={iconOf(item)} bars={playing ? item.code : undefined} still={!playing} />
            <h1 className="mt-5 text-3xl" data-testid="tingle-name">{nameOf(item.code)}</h1>
            <p className="mt-1 max-w-full truncate text-xs text-faint">
              {item.block.title}{item.block.uploader?.nickname ? ` · @${item.block.uploader.nickname}` : ''}
            </p>
            <div className="mt-5 h-1.5 w-full max-w-xs rounded-full bg-line">
              <div className="h-1.5 rounded-full bg-pink transition-[width] duration-200" style={{ width: `${progress * 100}%` }} />
            </div>
            <button type="button" className="mt-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink" onClick={() => play(step)}>
              <IoRefresh /> {t('tingleTest.replay')}
            </button>
          </div>

          <div className="mt-7 grid grid-cols-3 gap-2">
            <button type="button" className="btn-pink justify-center px-2" onClick={() => answer(SCORE.YES)} data-testid="tingle-yes">{t('tingleTest.yes')}</button>
            <button type="button" className="btn-line justify-center px-2" onClick={() => answer(SCORE.OKAY)} data-testid="tingle-okay">{t('tingleTest.okay')}</button>
            <button type="button" className="btn-line justify-center px-2" onClick={() => answer(SCORE.NO)} data-testid="tingle-no">{t('tingleTest.no')}</button>
          </div>
        </div>
        {audio}
      </div>
    );
  }

  // ---------- 결과 ----------
  if (step >= total && total > 0) {
    const okay = okayCodes(list, answers);
    return (
      <div className="page pb-20 pt-8">
        {codes.length ? (
          <div className="card mx-auto max-w-lg p-6 text-center sm:p-8" data-testid="tingle-result">
            <BrickTower items={codes.map((c) => byCode[c])} />
            <h1 className="mt-6 text-4xl" data-testid="tingle-type">{type}</h1>
            <p className="mt-2 text-muted" data-testid="tingle-likes">{t('tingleTest.likes', { names })}</p>
            {okay.length > 0 && <p className="mt-1 text-xs text-faint">{t('tingleTest.alsoOkay', { names: joinNames(okay.map(nameOf)) })}</p>}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button type="button" className="btn-pink justify-center" onClick={listen} disabled={busy} data-testid="tingle-listen">
                {busy ? t('tingleTest.building') : <><IoPlay /> {t('tingleTest.listen')}</>}
              </button>
              <button type="button" className="btn-line justify-center" onClick={share} data-testid="tingle-share">
                <IoShareSocial /> {t('tingleTest.share')}
              </button>
            </div>
            <button type="button" className="mt-4 inline-flex items-center gap-1 text-xs text-muted underline hover:text-ink" onClick={start}
              data-testid="tingle-retry"><IoRefresh /> {t('tingleTest.retry')}</button>
            <p className="mt-3 text-[11px] text-faint" data-testid="tingle-saved">
              {saved ? t('tingleTest.saved') : !isAuthenticated ? t('tingleTest.guestNote') : ''}
            </p>
          </div>
        ) : (
          <div className="card mx-auto max-w-lg p-6 text-center sm:p-8" data-testid="tingle-none">
            <h1 className="text-2xl">{t('tingleTest.noneTitle')}</h1>
            <p className="mt-2 text-sm text-muted">{t('tingleTest.noneLead')}</p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Link to="/shop" className="btn-pink justify-center">{t('tingleTest.toShop')}</Link>
              <button type="button" className="btn-line justify-center" onClick={start} data-testid="tingle-retry">
                <IoRefresh /> {t('tingleTest.retry')}
              </button>
            </div>
          </div>
        )}
        {audio}
      </div>
    );
  }

  // ---------- 처음 화면 (친구 결과로 왔으면 그것 먼저) ----------
  const friendItems = friend.map((c) => byCode[c]).filter(Boolean);
  return (
    <div className="page pb-20 pt-8">
      <div className="mx-auto max-w-lg">
        {friendItems.length > 0 && (
          <div className="card mb-5 flex flex-col items-center gap-3 p-4 text-center sm:flex-row sm:gap-4 sm:text-left" data-testid="tingle-friend">
            <BrickTower items={friendItems} small />
            <div className="min-w-0">
              <p className="font-bold">{t('tingleTest.friendTitle', { names: joinNames(friendItems.map((i) => nameOf(i.code))) })}</p>
              <p className="mt-0.5 text-sm text-muted">{t('tingleTest.friendLead')}</p>
            </div>
          </div>
        )}
        <div className="card p-6 sm:p-8" data-testid="tingle-intro">
          <h1 className="text-3xl sm:text-4xl">{t('tingleTest.title')}</h1>
          <p className="mt-3 text-muted">{t('tingleTest.lead')}</p>
          {total > 0 && (
            <>
              <div className="mt-5 flex flex-wrap gap-1.5" aria-hidden="true">
                {list.map((it) => <Brick key={it.code} color={it.color} width={44} height={26} icon={iconOf(it)} />)}
              </div>
              <p className="mt-4 text-xs text-faint">{t('tingleTest.meta', { n: total, min: testMinutes(total) })}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-faint"><IoHeadset /> {t('tingleTest.headphones')}</p>
            </>
          )}
          {error && <p className="mt-4 text-sm text-warn">{error}</p>}
          {!error && total === 0 && <p className="mt-4 text-sm text-muted">{t('tingleTest.empty')}</p>}
          <button type="button" className="btn-pink mt-6 w-full justify-center sm:w-auto" onClick={start} disabled={total === 0}
            data-testid="tingle-start">
            <IoPlay /> {t('tingleTest.start')}
          </button>
        </div>
      </div>
      {audio}
    </div>
  );
}

export default TingleTestPage;
