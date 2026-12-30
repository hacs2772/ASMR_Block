import React, { useEffect, useState } from 'react';
import { InstallBanner, ReturnBanner } from '../components/common/Install';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { catalogApi, errorMessage, playlistApi, recommendApi, sleepApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import { BlockRow } from '../components/block/BlockShelves';
import AppSection from '../components/home/AppSection';
import FeaturedBench from '../components/home/FeaturedBench';
import LoadFailed from '../components/common/LoadFailed';
import Hero from '../components/home/Hero';
import QuickStart from '../components/home/QuickStart';
import SellSection from '../components/home/SellSection';
import Tonight from '../components/home/Tonight';
import MyCombosNow from '../components/home/MyCombosNow';
import SleepCheck from '../components/sleep/SleepCheck';
import GoodNightCombos from '../components/sleep/GoodNightCombos';
import { useStopPreviewOnLeave } from '../hooks/usePreview';
import { tasteNames } from '../lib/recommend';
import useAuthStore from '../store/authStore';

const GAP = 'mt-[clamp(88px,10vw,150px)]';

/** 웹 첫 화면: 처음 온 사람 = 협탁 장면 → 트리거 고르기 → 추천 조합 나무판 → 블록 선반 → 한 줄 조합 → 앱 → 블록 판매 */
function HomePage() {
  const { t } = useTranslation();
  useStopPreviewOnLeave();
  const [groups, setGroups] = useState([]);
  const [blocks, setBlocks] = useState(null);
  const [combos, setCombos] = useState(null);
  const [rec, setRec] = useState(null);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  // 로그인했고 조합이 있으면 맨 위 = 내 조합 바로 듣기 (앱 홈과 같음), 처음 온 사람 장면·트리거 고르기는 빼고
  const [mine, setMine] = useState(isAuthenticated ? null : []);
  // 아침 카드(어젯밤 잘 잤어요?)도 같이 받아서 한 번에 그림. 뒤늦게 위로 끼어들면 보던 화면이 밀림 (늦으면 1초까지만 기다림)
  const [night, setNight] = useState(null);
  const [failed, setFailed] = useState(null); // 내 조합을 못 받음 → 처음 온 사람 화면이 아니라 이유를 보여 줌
  const [again, setAgain] = useState(0);
  useEffect(() => {
    setNight(null);
    setFailed(null);
    if (!isAuthenticated) { setMine([]); return undefined; }
    let alive = true;
    const asked = sleepApi.pending().catch(() => null).then((n) => { if (alive) setNight(n); });
    const late = new Promise((done) => { setTimeout(done, 1000); });
    playlistApi.mine().then((p) => p.content || []).catch((e) => { if (alive) setFailed(errorMessage(e)); return []; }).then(async (list) => {
      await Promise.race([asked, late]);
      if (alive) setMine(list);
    });
    return () => { alive = false; };
  }, [isAuthenticated, again]);
  const returning = isAuthenticated && mine?.length > 0;
  // 추천 조합 칸에는 남의 조합을 (내 조합은 바로 위에 있음, 남의 것이 없으면 그대로)
  const others = combos?.filter((c) => c.owner?.id !== user?.id) || [];
  const featured = (others.length > 0 ? others : combos || []).slice(0, 5);

  useEffect(() => {
    catalogApi.categories().then(setGroups).catch(() => setGroups([]));
    playlistApi.trending(10).then(setCombos).catch(() => setCombos([]));
  }, []);
  // 블록 칸: 로그인했고 취향을 알면 "취향 저격 블록", 아니면 요즘 뜨는 블록
  useEffect(() => {
    setBlocks(null);
    setRec(null);
    const trending = () => catalogApi.trending(12).then(setBlocks);
    const load = isAuthenticated
      ? recommendApi.blocks(12).then((r) => {
        if (!r.personalized) return trending();
        setRec(r);
        setBlocks(r.blocks);
        return undefined;
      })
      : trending();
    load.catch(() => setBlocks([]));
  }, [isAuthenticated]);

  // 로그인한 사람은 내 조합이 있는지 알 때까지 잠깐 기다림 (장면이 떴다가 바뀌지 않게)
  if (mine === null) return <BlockLoader className="py-40" />;
  const sleepCheck = isAuthenticated && night && <div className="page pt-6"><SleepCheck pending={night} onSkip={() => setNight(null)} /></div>;

  return (
    <div>
      {/* 아침 한 번: 어젯밤 잘 잤어요? (어젯밤 조합을 틀었을 때만) */}
      {returning && sleepCheck}
      {returning ? <MyCombosNow combos={mine} nickname={user?.nickname} />
        : failed ? <LoadFailed message={failed} onRetry={() => setAgain((n) => n + 1)} className="page pb-10 pt-14 sm:pt-20" /> : <Hero />}
      <InstallBanner />
      <ReturnBanner />
      {!returning && sleepCheck}

      {/* 잘 잤던 날 들은 조합 다시 듣기 (잠 기록에서 잘 잤어요라고 답한 밤의 조합, 없으면 안 보임) */}
      {isAuthenticated && <GoodNightCombos />}

      {/* 조합이 있는 사람: 한 줄 조합이 바로 아래 */}
      {returning && <Tonight className={GAP} />}

      {/* 첫 조합 바로 만들기: 트리거를 고르면 바로 쌓아서 듣기 */}
      {groups.length > 0 && !returning && !failed && <QuickStart groups={groups} className="mt-14 sm:mt-20" />}

      {featured.length > 0 && <div className={GAP}><FeaturedBench combos={featured} /></div>}

      <section className={GAP} data-testid="home-blocks">
        <div className="page relative z-10 pr-[150px] max-md:pr-5">
          <h2 className="h-section">{rec ? t('forYou.homeTitle') : t('home.trendTitle')}</h2>
          <p className="mt-3 max-w-[34em] text-muted">{rec ? t('forYou.homeEyebrow', { triggers: tasteNames(rec) }) : t('home.trendLead')}</p>
        </div>
        {blocks === null ? <BlockLoader small /> : blocks.length > 0 && (
          <BlockRow blocks={blocks} label={rec ? t('forYou.homeTitle') : t('home.trendTitle')} testId={rec ? 'home-for-you' : 'home-trending'} className="-mt-3" />
        )}
        <div className="page mt-4"><Link to={rec ? '/shop?tab=forYou' : '/shop'} className="btn-text"><span>{rec ? t('forYou.homeMore') : t('home.trendMore')}</span></Link></div>
      </section>

      {!returning && <Tonight className={GAP} />}
      <AppSection />
      <SellSection />
    </div>
  );
}

export default HomePage;
