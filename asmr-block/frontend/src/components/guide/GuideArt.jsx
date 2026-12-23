import React from 'react';
import { useTranslation } from 'react-i18next';
import lampPhoto from '../../assets/hero/lamp.webp';
import nightPhoto from '../../assets/hero/night.webp';
import GlassBlock from '../brand/GlassBlock';

/**
 * 사용법 카드 위의 움직이는 그림: 진짜 화면과 같은 선반·나무판 위에서 손가락이 하는 일을 보여 줌 (4초마다 되풀이, 앱 GuideArt.tsx와 같은 장면).
 * 움직임은 global.css의 .g-*. "동작 줄이기"를 켠 사람에게는 끝난 모습으로 멈춰 있음
 */
/** 자리는 모두 블록 한 칸(--u)의 몇 배로 (작은 휴대폰에서는 그림 전체가 조금 작아짐, global.css .g-art) */
const u = (n) => `calc(${n} * var(--u))`;
const cat = (code) => ({ code, groupCode: code.split('.')[0] });
const Finger = ({ className, style }) => <span className={`g-finger g-anim ${className}`} style={style} />;

/** 상점 선반에서 "담기"를 누르면 불이 켜지고 블록함으로 */
function CollectArt() {
  const { t } = useTranslation();
  const item = (code, n, first) => (
    <div className={`shelf-item ${first ? 'g-lit' : ''}`} style={{ '--n': n, '--on': 0.3, width: u(4.5) }}>
      <span className="shelf-block"><GlassBlock category={cat(code)} n={n} glow="s" /></span>
      <div className="shelf-label text-[15px] leading-snug">
        {t(`cat.${code.replace('.', '__')}`)}
        <span className="relative mt-1 block h-7 text-[14px] text-lamp-text">
          <span className={`absolute left-0 top-0 whitespace-nowrap border-b border-lamp-text/40 ${first ? 'g-swap-out g-anim' : ''}`}>{t('guideArt.add')}</span>
          {first && <span className="g-swap-in g-anim absolute left-0 top-0 whitespace-nowrap text-muted">{t('guideArt.inBox')}</span>}
        </span>
      </div>
    </div>
  );
  return (
    <div className="g-art" data-testid="guide-art-collect">
      <div className="shelf" style={{ marginTop: u(-1.44) }}>
        <div className="shelf-line gap-6 pl-10">
          {item('tap.tapping', 3, true)}{item('rain.rain', 4)}{item('crinkle.leaf', 3)}
        </div>
      </div>
      <Finger className="g-tap" style={{ left: 58, top: 'calc(4.98 * var(--u) + 37px)' }} />
    </div>
  );
}

/** 블록함의 블록을 꾹 눌러 나무판으로: 돌기에 딸깍 */
function DragArt() {
  const { t } = useTranslation();
  return (
    <div className="g-art" data-testid="guide-art-drag">
      <div className="bench bench-cut" style={{ '--s': 1.25, '--h': 4.7, '--on': 0.3 }}>
        <GlassBlock category={cat('rain.rain')} n={3} x={0} glow="b" />
        <GlassBlock category={cat('crinkle.leaf')} n={2} x={3} glow="b" />
      </div>
      {/* 블록함의 블록은 몇 번이고 다시 쓸 수 있어서 끌고 나도 그 자리에 남음 */}
      <div className="absolute opacity-45" style={{ left: u(3.35), top: u(4.469) }}><GlassBlock category={cat('tap.tapping')} n={3} on={0} /></div>
      <span className="absolute bottom-3 left-10 text-[13px] text-faint">{t('guideArt.myBlocks')}</span>
      {/* 끌리는 블록: 놓일 자리(셋째)에 그려 두고, 블록함 자리에서 옮겨 옴 */}
      <div className="g-drag g-anim g-lit absolute" style={{ left: u(6.25), top: u(1.119), '--dx': u(-2.9), '--dy': u(3.35) }}>
        <GlassBlock category={cat('tap.tapping')} n={3} />
        <Finger className="g-hold" style={{ left: u(1.5), top: u(1.06) }} />
      </div>
    </div>
  );
}

const TIMES = ['m30', 'h1', 'h3', 'h8'];
/** 얼마나 들을까요? 고르기 → 저장 → 완성본 만드는 중 */
function TimeArt() {
  const { t } = useTranslation();
  return (
    <div className="g-art flex flex-col justify-center px-8 sm:px-10" data-testid="guide-art-time">
      <p className="font-display text-[22px] tracking-[-0.03em]">{t('guideArt.howLong')}</p>
      <div className="g-times mt-2.5">
        {TIMES.map((k) => <span key={k}>{t(`guideArt.${k}`)}</span>)}
        <i className="g-dot g-anim lit-dot" />
      </div>
      <div className="mt-5 flex items-center gap-5">
        <span className="g-press g-anim btn-main btn-sm pointer-events-none">{t('guideArt.save')}</span>
        <div className="min-w-0 flex-1">
          <div className="bar overflow-hidden"><div className="g-fill g-anim" /></div>
          <p className="g-late g-anim mt-2 text-[13px] leading-snug text-muted">{t('guideArt.building')}</p>
        </div>
      </div>
    </div>
  );
}

/** 불을 끄면 블록이 켜지고, 정한 시간이 되면 스르르 꺼짐 */
function SleepArt() {
  const { t } = useTranslation();
  return (
    <div className="g-art" data-testid="guide-art-sleep">
      <img src={nightPhoto} alt="" className="g-photo" />
      <img src={lampPhoto} alt="" className="g-photo g-lamp g-anim" />
      <span className="g-dark g-anim absolute inset-0 bg-night" />
      <p className="g-late g-anim absolute bottom-4 left-8 text-[14px] text-ink sm:left-10">{t('guideArt.fades')}</p>
    </div>
  );
}

/** 쌓은 블록을 누르면 복제·빼기, 위에 얹으면 레이어드(둘째 줄) */
function EditArt() {
  const { t } = useTranslation();
  return (
    <div className="g-art" data-testid="guide-art-edit">
      <div className="bench bench-cut" style={{ '--s': 1.25, '--h': 7.3, '--on': 0.3 }}>
        <GlassBlock category={cat('tap.tapping')} n={3} x={0} glow="b" />
        <span className="g-pick"><GlassBlock category={cat('crinkle.leaf')} n={3} x={3} glow="b" /></span>
        <GlassBlock category={cat('whisper.whisper')} n={4} x={6} glow="b" />
        <GlassBlock category={cat('rain.rain')} n={3} x={5} row={1} className="g-layer g-anim" on={0.85} />
      </div>
      <Finger className="g-tap" style={{ left: u(5.75), top: u(4.69) }} />
      <span className="g-bubble g-anim absolute rounded-lg bg-card-active px-3 py-2 text-[14px]" style={{ left: u(4.3), top: u(2.06), boxShadow: 'inset 0 0 0 1px var(--hair-strong)' }}>{t('guideArt.copyRemove')}</span>
      <span className="g-name g-anim absolute text-[14px] text-ink" style={{ right: 'calc(100% - 5.4 * var(--u))', top: u(1.81) }}>{t('guideArt.layered')}</span>
    </div>
  );
}

const ARTS = { collect: CollectArt, drag: DragArt, time: TimeArt, sleep: SleepArt, edit: EditArt };

function GuideArt({ kind }) {
  const Art = ARTS[kind];
  return Art ? <div aria-hidden="true"><Art /></div> : null;
}

export default GuideArt;
