import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Trans, useTranslation } from 'react-i18next';
import { usePreviewStore } from '../../hooks/usePreview';
import { levelOf, turnOff, turnOn } from '../../lib/ambient';
import { useNoFabOver } from '../common/Feedback';
import { createHeroScene, fitScene, KEYS, spotsIn } from './heroScene';
import lampPhoto from '../../assets/hero/lamp.webp';
import lampTall from '../../assets/hero/lamp_m.webp';
import nightPhoto from '../../assets/hero/night.webp';
import nightTall from '../../assets/hero/night_m.webp';
import wave from '../../assets/hero/wave.mp3';
import fire from '../../assets/hero/fire.mp3';
import rain from '../../assets/hero/rain.mp3';
import keyboard from '../../assets/hero/keyboard.mp3';

/** 장면 속 블록 넷: 녹음 파일, 되풀이할 길이(초), 분류(아래 "들리는 중" 띠의 사진) */
const SOUNDS = {
  wave: { url: wave, loop: 14, code: 'rain.sea' },
  fire: { url: fire, loop: 16, code: 'nature.fire' },
  rain: { url: rain, loop: 16, code: 'rain.rain' },
  keyboard: { url: keyboard, loop: 14, code: 'tap.keyboard' },
};
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * 처음 온 사람의 첫 화면: 밤 협탁의 스탠드가 꺼지고 유리 블록에 불이 켜짐.
 * 블록을 누르면 그 소리가 들리고 그 블록만 소리에 맞춰 빛남, 스탠드를 누르면 불이 켜지고 꺼짐
 */
function Hero() {
  const { t } = useTranslation();
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const scene = useRef(null);
  const [spots, setSpots] = useState(null);
  const [drawn, setDrawn] = useState(false);
  const [still, setStill] = useState(calm);     // 사진 한 장으로만 (동작 줄이기·WebGL 없음)
  const [night, setNight] = useState(still);
  const [lampOn, setLampOn] = useState(false);
  const [playing, setPlaying] = useState(null);
  // 오른쪽 아래 안내 글을 떠 있는 의견 버튼이 가리지 않게 (휴대폰은 글이 왼쪽이라 안 겹침)
  const noFab = useNoFabOver('hero', !still);

  useEffect(() => {
    if (still) { setNight(true); return undefined; }
    const made = createHeroScene(canvasRef.current, {
      level: levelOf, onReady: () => setDrawn(true), onNight: () => setNight(true), onFail: () => { setDrawn(false); setStill(true); },
    });
    if (!made) { setStill(true); return undefined; }
    scene.current = made;
    return () => { made.destroy(); scene.current = null; };
  }, [still]);

  // 화면 크기에 맞춰 누를 자리와 장면을 다시 맞춤
  useEffect(() => {
    const measure = () => {
      const box = boxRef.current;
      if (!box) return;
      setSpots(spotsIn(fitScene(box.clientWidth, box.clientHeight)));
      scene.current?.resize();
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(boxRef.current);
    return () => watch.disconnect();
  }, []);

  useEffect(() => { scene.current?.play(playing); }, [playing]);
  useEffect(() => { scene.current?.lamp(lampOn); }, [lampOn]);
  // 나갈 때 소리 끄기 (띠의 끄기 버튼·다른 미리듣기도 같은 길로 끔)
  useEffect(() => () => KEYS.forEach((k) => turnOff(k, 0.3)), []);

  const press = (key) => {
    const store = usePreviewStore.getState();
    if (playing === key) { store.stop(); return; }
    if (playing) turnOff(playing);
    setPlaying(key);
    store.take({ title: t(`hero.sound.${key}`), category: { code: SOUNDS[key].code } }, () => { turnOff(key); setPlaying((now) => (now === key ? null : now)); });
    turnOn(key, SOUNDS[key].url, SOUNDS[key].loop).catch(() => {
      toast.error(t('hero.soundFailed'));
      usePreviewStore.getState().stop();
    });
  };
  const hover = (key) => (e) => { if (e.pointerType === 'mouse') scene.current?.hover(key); };

  return (
    <section ref={boxRef} data-testid="hero"
      className="hero relative isolate -mt-16 overflow-hidden sm:-mt-[72px]">
      <picture>
        <source media="(max-aspect-ratio: 49/50)" srcSet={still ? nightTall : lampTall} />
        <img src={still ? nightPhoto : lampPhoto} alt={t('hero.alt')} className="hero-fill" />
      </picture>
      {!still && <canvas ref={canvasRef} aria-hidden="true" className={`hero-fill transition-opacity duration-500 ${drawn ? 'opacity-100' : 'opacity-0'}`} />}

      <div className="page relative z-[3] pt-[92px] sm:pt-[clamp(128px,21vh,216px)]">
        <h1 className="text-[clamp(44px,5.9vw,84px)] leading-[1.16] [text-shadow:0_2px_40px_rgba(12,9,7,.4)]"><Trans i18nKey="hero.title" components={{ br: <br /> }} /></h1>
        <p className="mt-4 max-w-[23em] text-[16.5px] text-ink/85 [text-shadow:0_1px_20px_rgba(12,9,7,.5)] sm:mt-6 sm:text-[18px]">{t('hero.lead')}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3 sm:mt-8">
          <Link to="/create" className="btn-main min-h-[52px] px-7" data-testid="make-combo">{t('hero.make')}</Link>
          <Link to="/shop" state={{ guide: true }} data-testid="hero-browse" className="btn-text text-[16px] text-ink"><span>{t('home.browse')}</span></Link>
        </div>
      </div>

      {spots && !still && Object.entries(spots).map(([key, place]) => (
        <button key={key} type="button" style={place} className="absolute z-[2] rounded-[10px]" data-testid={`hero-${key}`}
          aria-label={key === 'lamp' ? t('hero.lamp') : t('hero.listen', { sound: t(`hero.sound.${key}`) })}
          aria-pressed={key === 'lamp' ? lampOn || !night : playing === key}
          onPointerEnter={hover(key)} onPointerLeave={hover(null)}
          onClick={() => (key === 'lamp' ? night && setLampOn((v) => !v) : press(key))} />
      ))}
      {!still && (
        <p className={`page absolute inset-x-0 bottom-8 z-[3] text-[15px] text-ink/80 transition-opacity duration-300 sm:text-right ${playing || !night ? 'opacity-0' : ''}`}>
          {lampOn ? t('hero.hintLamp') : t('hero.hint')}
          <span ref={noFab} aria-hidden="true" className="hidden h-px w-px sm:inline-block" />
        </p>
      )}
    </section>
  );
}

export default Hero;
