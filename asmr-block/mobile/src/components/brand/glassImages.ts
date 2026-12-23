/* 유리 블록 그림 이름표. asmr-block/design/render/app_assets.py가 만들어 줌 (손으로 고치지 않음) */
import type { ImageSourcePropType } from 'react-native';
import type { GlassName } from '@/lib/glass';

/** l·r = 왼쪽·오른쪽 끝 3칸, s = 가운데 8칸 이음 조각, n1~n3 = 1~3칸짜리 통그림 */
export type Strip = { l: ImageSourcePropType; s: ImageSourcePropType; r: ImageSourcePropType; n1: ImageSourcePropType; n2: ImageSourcePropType; n3: ImageSourcePropType };
export type GlowKind = 'b' | 'e' | 'u' | 's';

export const glassImages: Record<GlassName, { off: Strip; on: Strip }> = {
  tap: {
    off: { l: require('../../../assets/glass/b/tap_off_l.webp'), s: require('../../../assets/glass/b/tap_off_s.webp'), r: require('../../../assets/glass/b/tap_off_r.webp'), n1: require('../../../assets/glass/b/tap_off_1.webp'), n2: require('../../../assets/glass/b/tap_off_2.webp'), n3: require('../../../assets/glass/b/tap_off_3.webp') },
    on: { l: require('../../../assets/glass/b/tap_on_l.webp'), s: require('../../../assets/glass/b/tap_on_s.webp'), r: require('../../../assets/glass/b/tap_on_r.webp'), n1: require('../../../assets/glass/b/tap_on_1.webp'), n2: require('../../../assets/glass/b/tap_on_2.webp'), n3: require('../../../assets/glass/b/tap_on_3.webp') },
  },
  scratch: {
    off: { l: require('../../../assets/glass/b/scratch_off_l.webp'), s: require('../../../assets/glass/b/scratch_off_s.webp'), r: require('../../../assets/glass/b/scratch_off_r.webp'), n1: require('../../../assets/glass/b/scratch_off_1.webp'), n2: require('../../../assets/glass/b/scratch_off_2.webp'), n3: require('../../../assets/glass/b/scratch_off_3.webp') },
    on: { l: require('../../../assets/glass/b/scratch_on_l.webp'), s: require('../../../assets/glass/b/scratch_on_s.webp'), r: require('../../../assets/glass/b/scratch_on_r.webp'), n1: require('../../../assets/glass/b/scratch_on_1.webp'), n2: require('../../../assets/glass/b/scratch_on_2.webp'), n3: require('../../../assets/glass/b/scratch_on_3.webp') },
  },
  crinkle: {
    off: { l: require('../../../assets/glass/b/crinkle_off_l.webp'), s: require('../../../assets/glass/b/crinkle_off_s.webp'), r: require('../../../assets/glass/b/crinkle_off_r.webp'), n1: require('../../../assets/glass/b/crinkle_off_1.webp'), n2: require('../../../assets/glass/b/crinkle_off_2.webp'), n3: require('../../../assets/glass/b/crinkle_off_3.webp') },
    on: { l: require('../../../assets/glass/b/crinkle_on_l.webp'), s: require('../../../assets/glass/b/crinkle_on_s.webp'), r: require('../../../assets/glass/b/crinkle_on_r.webp'), n1: require('../../../assets/glass/b/crinkle_on_1.webp'), n2: require('../../../assets/glass/b/crinkle_on_2.webp'), n3: require('../../../assets/glass/b/crinkle_on_3.webp') },
  },
  whisper: {
    off: { l: require('../../../assets/glass/b/whisper_off_l.webp'), s: require('../../../assets/glass/b/whisper_off_s.webp'), r: require('../../../assets/glass/b/whisper_off_r.webp'), n1: require('../../../assets/glass/b/whisper_off_1.webp'), n2: require('../../../assets/glass/b/whisper_off_2.webp'), n3: require('../../../assets/glass/b/whisper_off_3.webp') },
    on: { l: require('../../../assets/glass/b/whisper_on_l.webp'), s: require('../../../assets/glass/b/whisper_on_s.webp'), r: require('../../../assets/glass/b/whisper_on_r.webp'), n1: require('../../../assets/glass/b/whisper_on_1.webp'), n2: require('../../../assets/glass/b/whisper_on_2.webp'), n3: require('../../../assets/glass/b/whisper_on_3.webp') },
  },
  slime: {
    off: { l: require('../../../assets/glass/b/slime_off_l.webp'), s: require('../../../assets/glass/b/slime_off_s.webp'), r: require('../../../assets/glass/b/slime_off_r.webp'), n1: require('../../../assets/glass/b/slime_off_1.webp'), n2: require('../../../assets/glass/b/slime_off_2.webp'), n3: require('../../../assets/glass/b/slime_off_3.webp') },
    on: { l: require('../../../assets/glass/b/slime_on_l.webp'), s: require('../../../assets/glass/b/slime_on_s.webp'), r: require('../../../assets/glass/b/slime_on_r.webp'), n1: require('../../../assets/glass/b/slime_on_1.webp'), n2: require('../../../assets/glass/b/slime_on_2.webp'), n3: require('../../../assets/glass/b/slime_on_3.webp') },
  },
  cut: {
    off: { l: require('../../../assets/glass/b/cut_off_l.webp'), s: require('../../../assets/glass/b/cut_off_s.webp'), r: require('../../../assets/glass/b/cut_off_r.webp'), n1: require('../../../assets/glass/b/cut_off_1.webp'), n2: require('../../../assets/glass/b/cut_off_2.webp'), n3: require('../../../assets/glass/b/cut_off_3.webp') },
    on: { l: require('../../../assets/glass/b/cut_on_l.webp'), s: require('../../../assets/glass/b/cut_on_s.webp'), r: require('../../../assets/glass/b/cut_on_r.webp'), n1: require('../../../assets/glass/b/cut_on_1.webp'), n2: require('../../../assets/glass/b/cut_on_2.webp'), n3: require('../../../assets/glass/b/cut_on_3.webp') },
  },
  rain: {
    off: { l: require('../../../assets/glass/b/rain_off_l.webp'), s: require('../../../assets/glass/b/rain_off_s.webp'), r: require('../../../assets/glass/b/rain_off_r.webp'), n1: require('../../../assets/glass/b/rain_off_1.webp'), n2: require('../../../assets/glass/b/rain_off_2.webp'), n3: require('../../../assets/glass/b/rain_off_3.webp') },
    on: { l: require('../../../assets/glass/b/rain_on_l.webp'), s: require('../../../assets/glass/b/rain_on_s.webp'), r: require('../../../assets/glass/b/rain_on_r.webp'), n1: require('../../../assets/glass/b/rain_on_1.webp'), n2: require('../../../assets/glass/b/rain_on_2.webp'), n3: require('../../../assets/glass/b/rain_on_3.webp') },
  },
  nature: {
    off: { l: require('../../../assets/glass/b/nature_off_l.webp'), s: require('../../../assets/glass/b/nature_off_s.webp'), r: require('../../../assets/glass/b/nature_off_r.webp'), n1: require('../../../assets/glass/b/nature_off_1.webp'), n2: require('../../../assets/glass/b/nature_off_2.webp'), n3: require('../../../assets/glass/b/nature_off_3.webp') },
    on: { l: require('../../../assets/glass/b/nature_on_l.webp'), s: require('../../../assets/glass/b/nature_on_s.webp'), r: require('../../../assets/glass/b/nature_on_r.webp'), n1: require('../../../assets/glass/b/nature_on_1.webp'), n2: require('../../../assets/glass/b/nature_on_2.webp'), n3: require('../../../assets/glass/b/nature_on_3.webp') },
  },
  place: {
    off: { l: require('../../../assets/glass/b/place_off_l.webp'), s: require('../../../assets/glass/b/place_off_s.webp'), r: require('../../../assets/glass/b/place_off_r.webp'), n1: require('../../../assets/glass/b/place_off_1.webp'), n2: require('../../../assets/glass/b/place_off_2.webp'), n3: require('../../../assets/glass/b/place_off_3.webp') },
    on: { l: require('../../../assets/glass/b/place_on_l.webp'), s: require('../../../assets/glass/b/place_on_s.webp'), r: require('../../../assets/glass/b/place_on_r.webp'), n1: require('../../../assets/glass/b/place_on_1.webp'), n2: require('../../../assets/glass/b/place_on_2.webp'), n3: require('../../../assets/glass/b/place_on_3.webp') },
  },
  noise: {
    off: { l: require('../../../assets/glass/b/noise_off_l.webp'), s: require('../../../assets/glass/b/noise_off_s.webp'), r: require('../../../assets/glass/b/noise_off_r.webp'), n1: require('../../../assets/glass/b/noise_off_1.webp'), n2: require('../../../assets/glass/b/noise_off_2.webp'), n3: require('../../../assets/glass/b/noise_off_3.webp') },
    on: { l: require('../../../assets/glass/b/noise_on_l.webp'), s: require('../../../assets/glass/b/noise_on_s.webp'), r: require('../../../assets/glass/b/noise_on_r.webp'), n1: require('../../../assets/glass/b/noise_on_1.webp'), n2: require('../../../assets/glass/b/noise_on_2.webp'), n3: require('../../../assets/glass/b/noise_on_3.webp') },
  },
};

/** 켜진 블록이 번지는 빛 (투명도 그림, tintColor로 색을 입힘): b 판 첫째 줄 · e 판 바깥 · u 둘째 줄 · s 선반 */
export const glowImages: Record<GlowKind, Strip> = {
  b: { l: require('../../../assets/glass/g/b_l.webp'), s: require('../../../assets/glass/g/b_s.webp'), r: require('../../../assets/glass/g/b_r.webp'), n1: require('../../../assets/glass/g/b_1.webp'), n2: require('../../../assets/glass/g/b_2.webp'), n3: require('../../../assets/glass/g/b_3.webp') },
  e: { l: require('../../../assets/glass/g/e_l.webp'), s: require('../../../assets/glass/g/e_s.webp'), r: require('../../../assets/glass/g/e_r.webp'), n1: require('../../../assets/glass/g/e_1.webp'), n2: require('../../../assets/glass/g/e_2.webp'), n3: require('../../../assets/glass/g/e_3.webp') },
  u: { l: require('../../../assets/glass/g/u_l.webp'), s: require('../../../assets/glass/g/u_s.webp'), r: require('../../../assets/glass/g/u_r.webp'), n1: require('../../../assets/glass/g/u_1.webp'), n2: require('../../../assets/glass/g/u_2.webp'), n3: require('../../../assets/glass/g/u_3.webp') },
  s: { l: require('../../../assets/glass/g/s_l.webp'), s: require('../../../assets/glass/g/s_s.webp'), r: require('../../../assets/glass/g/s_r.webp'), n1: require('../../../assets/glass/g/s_1.webp'), n2: require('../../../assets/glass/g/s_2.webp'), n3: require('../../../assets/glass/g/s_3.webp') },
};

/** 기본 사진 (이름은 lib/glass.ts PHOTO_BY_CODE) */
export const photoImages: Record<string, ImageSourcePropType> = {
  bed: require('../../../assets/glass/p/bed.webp'),
  bird: require('../../../assets/glass/p/bird.webp'),
  books: require('../../../assets/glass/p/books.webp'),
  brush: require('../../../assets/glass/p/brush.webp'),
  candle: require('../../../assets/glass/p/candle.webp'),
  candles: require('../../../assets/glass/p/candles.webp'),
  cherries: require('../../../assets/glass/p/cherries.webp'),
  clock: require('../../../assets/glass/p/clock.webp'),
  clouds: require('../../../assets/glass/p/clouds.webp'),
  coffee: require('../../../assets/glass/p/coffee.webp'),
  comb: require('../../../assets/glass/p/comb.webp'),
  crossing: require('../../../assets/glass/p/crossing.webp'),
  drive: require('../../../assets/glass/p/drive.webp'),
  fire: require('../../../assets/glass/p/fire.webp'),
  foil: require('../../../assets/glass/p/foil.webp'),
  forest: require('../../../assets/glass/p/forest.webp'),
  fries: require('../../../assets/glass/p/fries.webp'),
  frost: require('../../../assets/glass/p/frost.webp'),
  glass: require('../../../assets/glass/p/glass.webp'),
  headphones: require('../../../assets/glass/p/headphones.webp'),
  honey: require('../../../assets/glass/p/honey.webp'),
  keyboard: require('../../../assets/glass/p/keyboard.webp'),
  laundry: require('../../../assets/glass/p/laundry.webp'),
  leaves: require('../../../assets/glass/p/leaves.webp'),
  market: require('../../../assets/glass/p/market.webp'),
  mic: require('../../../assets/glass/p/mic.webp'),
  nails: require('../../../assets/glass/p/nails.webp'),
  pages: require('../../../assets/glass/p/pages.webp'),
  plane: require('../../../assets/glass/p/plane.webp'),
  pot: require('../../../assets/glass/p/pot.webp'),
  radio: require('../../../assets/glass/p/radio.webp'),
  rain: require('../../../assets/glass/p/rain.webp'),
  rope: require('../../../assets/glass/p/rope.webp'),
  sand: require('../../../assets/glass/p/sand.webp'),
  scissors: require('../../../assets/glass/p/scissors.webp'),
  snow: require('../../../assets/glass/p/snow.webp'),
  stars: require('../../../assets/glass/p/stars.webp'),
  stream: require('../../../assets/glass/p/stream.webp'),
  tent: require('../../../assets/glass/p/tent.webp'),
  thunder: require('../../../assets/glass/p/thunder.webp'),
  towel: require('../../../assets/glass/p/towel.webp'),
  tweed: require('../../../assets/glass/p/tweed.webp'),
  wave: require('../../../assets/glass/p/wave.webp'),
  wax: require('../../../assets/glass/p/wax.webp'),
  wood: require('../../../assets/glass/p/wood.webp'),
};

export const benchImage: ImageSourcePropType = require('../../../assets/glass/bench.webp');
export const benchStartImage: ImageSourcePropType = require('../../../assets/glass/bench_start.webp');
export const shelfImage: ImageSourcePropType = require('../../../assets/glass/shelf.webp');
export const lampImage: ImageSourcePropType = require('../../../assets/glass/lamp_off.webp');
export const lampGlowImage: ImageSourcePropType = require('../../../assets/glass/lamp_glow.webp');
/** 사용법 그림의 침대 옆 협탁: 전등 켠 방 · 불 끄고 블록만 켜진 방 */
export const roomLampImage: ImageSourcePropType = require('../../../assets/glass/room_lamp.webp');
export const roomNightImage: ImageSourcePropType = require('../../../assets/glass/room_night.webp');
