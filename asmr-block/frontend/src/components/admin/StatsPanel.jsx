import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { adminApi, errorMessage } from '../../api/api';
import BlockLoader from '../brand/BlockLoader';
import { AdminHead } from './AdminRow';

const fmt = (n) => (n >= 10000 ? `${(n / 10000).toFixed(n >= 100000 ? 0 : 1)}만` : n.toLocaleString('ko-KR'));
const dayLabel = (iso) => { const [, m, d] = iso.split('-'); return `${Number(m)}/${Number(d)}`; };

/** 관리자: 베타 반응 숫자 한눈에 (숫자 칸 + 최근 14일 작은 막대 셋 + 표로 보기) */
function StatsPanel({ onOpenFeedback, onOpenReports }) {
  const [stats, setStats] = useState(null);
  const [table, setTable] = useState(false);
  const [funnelDays, setFunnelDays] = useState(14);

  useEffect(() => {
    adminApi.stats(funnelDays).then(setStats).catch((e) => { toast.error(errorMessage(e)); setStats(false); });
  }, [funnelDays]);
  if (stats === null) return <BlockLoader small label="불러오는 중" />;
  if (!stats) return <p className="text-muted">숫자를 불러오지 못했어요.</p>;

  const { people, activity, content, newFeedback, days, funnel } = stats;
  const series = [
    { key: 'signups', title: '새로 온 사람', unit: '명' },
    { key: 'combos', title: '새로 만든 조합', unit: '개' },
    { key: 'plays', title: '재생', unit: '번' },
  ];

  return (
    <div>
      {(stats.openReports > 0 || newFeedback > 0) && (
        <div className="mb-9 flex flex-wrap gap-x-9 gap-y-1">
          {stats.openReports > 0 && (
            <button type="button" onClick={onOpenReports} data-testid="stats-reports" className="btn-text text-[16px]">
              <i className="lit-dot" aria-hidden="true" /><span>새 신고 {stats.openReports}건 처리하기</span>
            </button>
          )}
          {newFeedback > 0 && (
            <button type="button" onClick={onOpenFeedback} className="btn-text text-[16px]">
              <i className="lit-dot" aria-hidden="true" /><span>새 의견 {newFeedback}개 읽기</span>
            </button>
          )}
        </div>
      )}

      <div className="figures" data-testid="stat-tiles">
        <Tile label="들어온 사람" value={people.total} delta={people.newToday} deltaLabel="오늘"
          sub={`베타 손님 ${fmt(people.betaGuests)} · 가입 회원 ${fmt(people.members)}`} />
        <Tile label="만든 조합" value={activity.combos} delta={activity.combos7d} deltaLabel="7일"
          sub={`공개 ${fmt(activity.publicCombos)} · 한 번에 담기 ${fmt(activity.collects)}`} />
        <Tile label="최근 7일 재생" value={activity.plays7d} delta={activity.plays24h} deltaLabel="24시간"
          sub={`지금까지 ${fmt(activity.playsTotal)}`} />
        <Tile label="상점 블록" value={content.approvedBlocks}
          sub={`샘플 ${fmt(content.sampleBlocks)} · 올라온 블록 ${fmt(content.userUploads)} · 승인 대기 ${fmt(content.pendingBlocks)}`} />
      </div>
      <p className="mt-6 max-w-[52em] text-[14px] leading-relaxed text-faint">
        관리자·샘플 계정은 빼고 센 숫자예요. 재생은 로그인한 사람이 들은 횟수예요(30분 안에 다시 들으면 1번). 날짜는 한국 시간이에요.
        방문자 수는 Cloudflare → asmrblock.com → Analytics에서 볼 수 있어요.
      </p>

      {funnel && <Funnel funnel={funnel} days={funnelDays} onDays={setFunnelDays} />}

      <section className="mt-16">
        <AdminHead title="최근 14일" action={(
          <button type="button" className="btn-text" onClick={() => setTable((v) => !v)} aria-pressed={table}><span>{table ? '막대로 보기' : '표로 보기'}</span></button>
        )} />
        {table ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[460px] text-[15px] tabular-nums">
              <thead className="text-muted">
                <tr className="border-b border-line-strong">
                  <th className="py-3 text-left font-normal">날짜</th>
                  {series.map((s) => <th key={s.key} className="py-3 pl-4 text-right font-normal">{s.title}</th>)}
                </tr>
              </thead>
              <tbody>
                {[...days].reverse().map((d, i) => (
                  <tr key={d.date} className="border-b border-line">
                    <td className="py-2.5 text-muted">{dayLabel(d.date)}{i === 0 ? ' (오늘)' : ''}</td>
                    {series.map((s) => <td key={s.key} className="py-2.5 pl-4 text-right">{d[s.key]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-7 grid gap-x-12 gap-y-10 md:grid-cols-3">
            {series.map((s) => <MiniBars key={s.key} title={s.title} unit={s.unit} days={days} valueKey={s.key} />)}
          </div>
        )}
      </section>

      <section className="mt-16">
        <AdminHead title="서버와 기능" />
        <div className="rows mt-5">
          <SampleBar />
          {stats.disk && <DiskBar disk={stats.disk} onCleaned={() => adminApi.stats(funnelDays).then(setStats).catch(() => {})} />}
          {stats.storage && <StorageLine storage={stats.storage} />}
          {stats.ai && <AiLine ai={stats.ai} />}
          <Line title="코인 패스" testId="coin-pass-line">지금 구독 {stats.coinPass ?? 0}명 (테스트 결제 빼고, 켜는 법은 docs/iap_guide.md)</Line>
          {stats.sleep && (
            <Line title="잠 기록" testId="sleep-line">
              최근 14일 {stats.sleep.rated}번 · 잘 잤어요 {stats.sleep.good} · 그저 그래요 {stats.sleep.okay} · 못 잤어요 {stats.sleep.bad}
            </Line>
          )}
        </div>
      </section>
    </div>
  );
}

/** 이름 · 설명(·버튼) 한 줄 */
function Line({ title, testId, action, children }) {
  return (
    <div className="grid gap-x-10 gap-y-2 py-5 md:grid-cols-[200px_minmax(0,1fr)_auto] md:items-start" data-testid={testId}>
      <p className="font-medium">{title}</p>
      <div className="max-w-[46em] text-[15px] leading-relaxed text-muted">{children}</div>
      {action}
    </div>
  );
}

const gb = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(mb >= 10240 ? 0 : 1)}GB` : `${mb}MB`);

/** 서버 디스크 (올린 소리·완성본이 저장되는 회사 PC 디스크): 남은 공간, 완성본 크기, 오래된 완성본 정리 */
function DiskBar({ disk, onCleaned }) {
  const [busy, setBusy] = useState(false);
  const cleanup = async () => {
    setBusy(true);
    try {
      const res = await adminApi.cleanup();
      toast.success(res.data.freedMb > 0 ? `${res.message} (${gb(res.data.freedMb)} 비움)` : res.message);
      onCleaned?.();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const usedPct = disk.totalMb > 0 ? Math.round(((disk.totalMb - disk.freeMb) / disk.totalMb) * 100) : 0;
  return (
    <Line title="서버 디스크" testId="disk-bar" action={(
      <button type="button" className="btn-line btn-sm justify-self-start" onClick={cleanup} disabled={busy} data-testid="cleanup">
        {busy ? '정리하는 중…' : '오래된 완성본 정리'}
      </button>
    )}>
      <p><span className={disk.low ? 'text-warn' : 'text-ink'}>남은 공간 {gb(disk.freeMb)}</span> / {gb(disk.totalMb)}</p>
      <div className="bar my-3 max-w-[420px] overflow-hidden" aria-hidden="true"><div style={{ width: `${usedPct}%` }} /></div>
      <p>
        {disk.low ? '공간이 얼마 안 남았어요. 오래된 완성본을 정리하거나 PC 디스크를 비워 주세요. ' : ''}
        완성본(합친 소리) {gb(disk.rendersMb)}. 30일 넘게 안 들은 건 매일 새벽 저절로 정리돼요(다시 들으면 다시 만들어짐).
      </p>
    </Line>
  );
}

/**
 * 파일 저장소: 이 PC(local) 또는 클라우드(Cloudflare R2, s3). 클라우드로 바꾼 뒤에는 옛 파일 옮기기 상태
 * (docs/r2_guide.md: .env.public 에 R2 키를 넣고 재시작하면 바뀜)
 */
function StorageLine({ storage }) {
  const cloud = storage.type === 's3';
  const left = storage.pending;
  return (
    <Line title="파일 저장소" testId="storage-line">
      {cloud ? (
        <>
          클라우드 (버킷 {storage.bucket})
          {storage.total > 0 && (
            <> · 옛 파일 옮기기 {storage.done}/{storage.total}
              {storage.running ? ' (옮기는 중… 그동안은 옛 파일로 재생돼요)' : left > 0 ? ` · ${left}개 남음(다음에 켤 때 다시)` : ' · 끝'}
              {storage.failed > 0 && <span className="text-warn"> · 실패 {storage.failed}</span>}
            </>
          )}
        </>
      ) : '이 PC 디스크 (클라우드로 옮기려면 docs/r2_guide.md)'}
    </Line>
  );
}

/** AI 조합 (오늘 밤 조합의 한 줄 → Claude API): 켜졌는지 · 오늘/이번 달 횟수 · 대략 요금 (키는 .env.public, docs/ai_guide.md) */
function AiLine({ ai }) {
  return (
    <Line title="AI 조합" testId="ai-line">
      {ai.enabled ? (
        <>
          켜짐 ({ai.model}) · 오늘 {ai.todayCalls}번 · 이번 달 {ai.monthCalls}번
          {ai.monthFailed > 0 && <span className="text-warn"> (실패 {ai.monthFailed})</span>}
          {' '}· 대략 ${ai.monthUsd.toFixed(2)} (약 {ai.monthKrw.toLocaleString()}원)
          {' '}· 하루 한도 한 사람 {ai.dailyPerUser}번 / 전체 {ai.dailyTotal}번
        </>
      ) : (
        <>꺼짐. 한 줄은 낱말로 찾아 쌓아요 (켜려면 docs/ai_guide.md{ai.monthCalls > 0 ? ` · 이번 달 ${ai.monthCalls}번 썼음` : ''})</>
      )}
    </Line>
  );
}

/**
 * 샘플 블록·샘플 조합 한꺼번에 숨기기/다시 보이기 (진짜 블록이 모이면).
 * 숨겨도 이미 담은 사람의 블록함·조합에서는 그대로 들을 수 있음
 */
function SampleBar() {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { adminApi.samples().then(setS).catch(() => setS(false)); }, []);
  if (!s || s.blocks + s.combos === 0) return null;

  const toggle = async () => {
    const next = !s.visible;
    if (!next && !window.confirm('샘플 블록과 샘플 조합을 상점·추천 조합에서 숨길까요?\n이미 담은 사람은 그대로 들을 수 있고, 언제든 다시 보이게 할 수 있어요.')) return;
    setBusy(true);
    try {
      const res = await adminApi.setSamples(next);
      setS(res.data);
      toast.success(res.message);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Line title="샘플" testId="sample-bar" action={(
      <button type="button" className="btn-line btn-sm justify-self-start" onClick={toggle} disabled={busy} data-testid="sample-toggle">
        {busy ? '바꾸는 중…' : s.visible ? '샘플 숨기기' : '샘플 다시 보이기'}
      </button>
    )}>
      <span className={s.visible ? 'text-ink' : 'text-warn'}>샘플 블록 {s.blocks}개 · 샘플 조합 {s.combos}개, {s.visible ? '상점에 보이는 중' : '숨김'}.</span>{' '}
      상점에 진짜 블록은 {s.realBlocks}개예요.{' '}
      {s.visible
        ? (s.realBlocks >= 10 ? '진짜 블록이 충분해요. 샘플을 숨겨도 좋아요.' : '진짜 블록이 10개쯤 모이면 샘플을 숨기는 걸 추천해요.')
        : '상점·추천 조합에서만 빠졌고, 이미 담은 사람은 그대로 들어요.'}
    </Line>
  );
}

const FUNNEL_DAYS = [7, 14, 30];
const pct = (n, of) => (of > 0 ? Math.round((n / of) * 100) : 0);

/**
 * 어디서 그만두나요: 최근 N일 안에 들어온 사람이 각 단계까지 간 비율 (단계마다 따로 셈, 막대 하나 = 한 단계).
 * 앞 단계보다 가장 많이 줄어든 곳에 표시. "다시 옴"은 어제까지 들어온 사람 중 비율
 */
function Funnel({ funnel, days, onDays }) {
  const f = funnel;
  const steps = [
    { key: 'joined', title: '들어옴', note: '가입·베타 손님', value: f.joined, of: f.joined },
    { key: 'collected', title: '블록을 직접 담음', note: '처음 받은 블록 빼고', value: f.collected, of: f.joined },
    { key: 'hasCombo', title: '내 조합이 생김', note: `직접 만듦 ${f.madeCombo} · 추천 조합 담음 ${f.collectedCombo}`, value: f.hasCombo, of: f.joined },
    { key: 'listened', title: '조합을 틀어 봄', value: f.listened, of: f.joined },
    { key: 'listened10m', title: '10분 넘게 들음', note: '잠들 때까지 들었는지', value: f.listened10m, of: f.joined },
    { key: 'cameBack', title: '다음 날 이후 다시 옴', note: `어제까지 들어온 ${f.canComeBack}명 중`, value: f.cameBack, of: f.canComeBack },
  ];
  // 앞 단계보다 가장 많이 줄어든 곳 (들어옴~10분, 5명 이상일 때만)
  let worst = null;
  if (f.joined >= 5) {
    let drop = 0;
    for (let i = 1; i < 5; i += 1) {
      const d = steps[i - 1].value - steps[i].value;
      if (d > drop) { drop = d; worst = steps[i].key; }
    }
  }

  return (
    <section className="mt-16" data-testid="funnel">
      <AdminHead title="어디서 그만두나요?" action={(
        <div className="tabs">
          {FUNNEL_DAYS.map((d) => (
            <button key={d} type="button" className="tab" onClick={() => onDays(d)} aria-pressed={days === d}>{d}일</button>
          ))}
        </div>
      )}>
        최근 {f.days}일 안에 들어온 사람이 어디까지 써 봤는지예요. 단계마다 따로 세서, 앞 단계보다 많을 수도 있어요.
      </AdminHead>
      <div className="rows mt-6">
        {steps.map((s) => {
          const p = pct(s.value, s.of);
          return (
            <div key={s.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-3 py-4 md:grid-cols-[260px_minmax(0,1fr)_120px]" data-testid={`funnel-${s.key}`}>
              <div className="min-w-0">
                <p className="font-medium">{s.title}</p>
                {worst === s.key ? <p className="text-[14px] text-warn">앞 단계에서 여기로 올 때 가장 많이 그만둬요</p>
                  : s.note && <p className="text-[14px] text-muted">{s.note}</p>}
              </div>
              <p className="text-right tabular-nums md:order-last">
                {fmt(s.value)}명 <span className="text-muted">{s.key === 'joined' ? '' : `${p}%`}</span>
              </p>
              <div className="bar col-span-2 md:col-span-1" aria-hidden="true">
                <div style={{ width: `${s.of > 0 ? Math.max(s.value > 0 ? 1 : 0, p) : 0}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      {f.joined < 5 && <p className="mt-4 text-[14px] text-faint">아직 사람이 적어서 비율이 크게 흔들려요. 10명쯤 모이면 볼 만해져요.</p>}
    </section>
  );
}

/** 숫자 칸: 이름 · 큰 숫자 · (선택) 늘어난 수 · 한 줄 설명 */
function Tile({ label, value, delta, deltaLabel, sub }) {
  return (
    <div className="figure">
      <span className="figure-label">{label}</span>
      <span className="figure-value">
        {fmt(value)}
        {deltaLabel && delta > 0 && <span className="ml-2.5 font-sans text-[15px] tracking-normal text-lamp-text">{deltaLabel} +{fmt(delta)}</span>}
      </span>
      <span className="mt-2 block pr-3 text-[14px] leading-relaxed text-muted">{sub}</span>
    </div>
  );
}

/**
 * 14일 작은 막대 (한 가지 숫자만, 오늘은 밝게·지난날은 흐리게).
 * 막대 위만 살짝 둥글게, 막대 사이 2px, 막대에 마우스·키보드를 올리면 날짜와 숫자
 */
function MiniBars({ title, unit, days, valueKey }) {
  const [hover, setHover] = useState(null);
  const W = 280;
  const H = 72;
  const gap = 2;
  const barW = (W - gap * (days.length - 1)) / days.length;
  const max = Math.max(1, ...days.map((d) => d[valueKey]));
  const total = days.reduce((n, d) => n + d[valueKey], 0);
  const peak = Math.max(...days.map((d) => d[valueKey]));
  const shown = hover === null ? null : days[hover];

  return (
    <div className="relative">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-medium">{title}</p>
        <p className="text-[15px] text-muted">14일 {fmt(total)}{unit}</p>
      </div>
      <div className="relative mt-5">
        {shown && (
          <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[7px] bg-paper px-2.5 py-1 text-[14px] font-medium text-night"
            style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}>
            {dayLabel(shown.date)}{hover === days.length - 1 ? ' 오늘' : ''} · {shown[valueKey]}{unit}
          </div>
        )}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[72px] w-full" role="img"
          aria-label={`${title}: 최근 14일 합계 ${total}${unit}, 가장 많은 날 ${peak}${unit}`}>
          {days.map((d, i) => {
            const v = d[valueKey];
            const h = v === 0 ? 0 : Math.max(3, (v / max) * (H - 4));
            const x = i * (barW + gap);
            const r = Math.min(2.5, barW / 2, h);
            const today = i === days.length - 1;
            return (
              <g key={d.date}>
                {h > 0 && (
                  <path className={`${today ? 'fill-lamp' : 'fill-line-strong'} ${hover === i ? 'opacity-80' : ''}`}
                    d={`M${x},${H} V${H - h + r} Q${x},${H - h} ${x + r},${H - h} H${x + barW - r} Q${x + barW},${H - h} ${x + barW},${H - h + r} V${H} Z`} />
                )}
                {/* 막대보다 넓은 투명 칸이 마우스·키보드를 받음 */}
                <rect x={x - gap / 2} y="0" width={barW + gap} height={H} fill="transparent" tabIndex={0} role="img"
                  aria-label={`${dayLabel(d.date)} ${v}${unit}`}
                  onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
              </g>
            );
          })}
          <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} className="stroke-line-strong" strokeWidth="1" />
        </svg>
        <div className="mt-2 flex justify-between text-[13px] text-faint">
          <span>{dayLabel(days[0].date)}</span>
          <span>오늘</span>
        </div>
      </div>
    </div>
  );
}

export default StatsPanel;
