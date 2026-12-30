import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { catalogApi, errorMessage, playlistApi } from '../../api/api';
import authApi from '../../api/authApi';
import { useNoFabOver } from '../common/Feedback';
import useWidth from '../../hooks/useWidth';
import useAuthStore from '../../store/authStore';
import { categoryLabel, shortName } from '../../lib/blocks';
import GlassBlock from '../brand/GlassBlock';
import ListenTime from '../common/ListenTime';

const MAX = 5;

/**
 * 첫 조합 바로 만들기: "어떤 소리에 팅글이 오세요?" 선반의 트리거 블록을 눌러 불을 켜면 무료 블록을 담고 조합을 쌓아
 * 완성본까지 시작한 뒤 듣기 화면으로 (서버 POST /playlists/quick-start). 로그인 안 했으면 베타 손님으로 먼저.
 * 블록 편집 없이 처음 온 사람이 바로 "내 조합"을 들어 보게 (앱 TriggerPicker와 같은 흐름)
 */
function QuickStart({ groups: given, title, className = '' }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated, betaLogin } = useAuthStore();
  const [groups, setGroups] = useState(given || []);
  const [picked, setPicked] = useState([]);
  const [listen, setListen] = useState(60);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (given) setGroups(given);
    else catalogApi.categories().then(setGroups).catch(() => setGroups([]));
  }, [given]);

  const noFab = useNoFabOver('quick-start', groups.length > 0);

  const toggle = (code) => setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : p.length >= MAX ? p : [...p, code]));

  const start = async () => {
    if (!picked.length || busy) return;
    setBusy(true);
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
      // 영어 화면이면 조합 이름도 영어로 (한국어는 서버가 정한 이름 그대로)
      const names = picked.map((code) => shortName(categoryLabel(groups.find((g) => g.code === code)))).filter(Boolean).join(', ');
      const comboTitle = i18n.language === 'en' ? t('quick.comboTitle', { names }).slice(0, 100) : undefined;
      const combo = await playlistApi.quickStart(picked, listen, comboTitle);
      toast.success(t('quick.done'));
      navigate(`/listen/${combo.id}`);
    } catch (e) {
      toast.error(errorMessage(e, t('quick.failed')));
    } finally {
      setBusy(false);
    }
  };

  if (!groups.length) return null;
  return (
    <section className={className} data-testid="quick-start">
      <div className="page relative z-10">
        <h2 className="h-section">{title || t('quick.title')}</h2>
        <p className="mt-3 max-w-[34em] text-muted">{t('quick.hint', { max: MAX })}</p>
      </div>
      <TriggerShelf groups={groups} picked={picked} onToggle={toggle} />
      <div className="page mt-7 flex flex-wrap items-center gap-x-10 gap-y-4 sm:mt-9">
        <ListenTime value={listen} onChange={setListen} />
        <div ref={noFab} className="flex w-full flex-wrap items-center gap-x-6 gap-y-1 sm:ml-auto sm:w-auto">
          <Link to="/tingle-test" className="btn-text order-2 sm:order-1" data-testid="quick-tingle-test"><span>{t('tingleTest.entry')}</span></Link>
          <button type="button" className="btn-main order-1 w-full sm:order-2 sm:w-auto" onClick={start} disabled={!picked.length || busy} data-testid="quick-start-go">
            {busy ? t('quick.building') : picked.length ? t('quick.go') : t('quick.pickFirst')}
          </button>
        </div>
      </div>
      {!isAuthenticated && <p className="page mt-3 text-[14px] text-faint sm:text-right">{t('quick.guestNote')}</p>}
    </section>
  );
}

/** 트리거 묶음마다 유리 블록 하나: 누르면 불이 켜짐. PC는 선반 한 줄, 휴대폰은 다섯 개씩 두 줄(이름은 짧게) */
export function TriggerShelf({ groups, picked, onToggle, testId = 'home-trigger' }) {
  const [ref, width] = useWidth();
  const perRow = width >= 860 ? groups.length : 5;
  const short = width < 560;
  const rows = [];
  for (let i = 0; i < groups.length; i += perRow) rows.push(groups.slice(i, i + perRow));
  const pitch = width / Math.min(perRow, 10);
  const u = [56, 48, 40, 32, 24].find((x) => x * 2 + Math.max(6, x * 0.34) <= pitch) || 24;
  return (
    <>
      <div className="page"><div ref={ref} /></div>
      {width > 0 && rows.map((row) => (
        <div key={row[0].id} className="shelf trigger-shelf" style={{ '--u': `${u}px` }}>
          <div className="page">
            <div className="shelf-line" style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(perRow, 10)}, minmax(0, 1fr))` }}>
              {row.map((g) => {
                const on = picked.includes(g.code);
                return (
                  <button key={g.id} type="button" onClick={() => onToggle(g.code)} aria-pressed={on} aria-label={categoryLabel(g)} data-testid={`${testId}-${g.code}`}
                    className="lightable shelf-item flex flex-col items-start text-left" style={{ '--n': 2, ...(on ? { '--on': 1 } : null) }}>
                    <span className="shelf-block"><GlassBlock category={g} n={2} glow="s" /></span>
                    <span className={`shelf-label leading-snug transition-colors ${short ? 'shelf-label-short' : 'text-[16px]'} ${on ? 'text-ink' : 'text-muted'}`}>{short ? shortName(categoryLabel(g)) : categoryLabel(g)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

export default QuickStart;
