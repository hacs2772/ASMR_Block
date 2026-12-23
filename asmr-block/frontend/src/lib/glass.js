import { TRIGGER_COLOR } from './blocks';

/**
 * 유리 블록 규칙 (앱 mobile/src/lib/glass.ts와 같은 값·같은 답).
 * - 블록 길이 = 소리 길이: 1분 = 돌기 한 칸. 줄에 끼우면 늘 돌기에 딱 맞음
 * - 유리 색 = 트리거 묶음. 사진과 안 어울리는 몇 가지 소리만 다른 색 (모닥불은 붉은 유리, 바다는 청록 유리)
 * - 겉면 사진 = 크리에이터가 올린 사진 → 없으면 그 소리에 어울리는 기본 사진
 */
export const STUD_SECONDS = 60;
/** 소리 길이(초) → 돌기 몇 칸 (아주 짧아도 한 칸) */
export const studsOf = (seconds) => Math.max(1, Math.round((seconds || 0) / STUD_SECONDS));

/** 유리 색 10가지 = 그림 파일 이름 앞부분. 값은 켜졌을 때 번지는 빛 색 */
export const GLASS_LIGHT = {
  tap: '#ffab4d', scratch: '#ffcf4a', crinkle: '#b4ea55', whisper: '#ff7d9c', slime: '#b07cff',
  cut: '#ff6a2b', rain: '#4d8bff', nature: '#4fd98a', place: '#2cc4c4', noise: '#b6c4e6',
};
const GLASS_BY_CODE = { 'nature.fire': 'cut', 'nature.night': 'slime', 'rain.sea': 'place', 'rain.water': 'place' };

const rgb = (hex) => {
  const n = String(hex || '').replace('#', '').padEnd(6, '0');
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) || 0);
};
/** 관리자가 새로 만든 묶음: 색이 가장 가까운 유리 */
function nearestGlass(color) {
  if (!color) return 'noise';
  const a = rgb(color);
  const far = (hex) => rgb(hex).reduce((sum, v, i) => sum + (v - a[i]) ** 2, 0);
  return Object.keys(TRIGGER_COLOR).reduce((best, k) => (far(TRIGGER_COLOR[k]) < far(TRIGGER_COLOR[best]) ? k : best), 'noise');
}

/** 분류(블록의 category, 트리거 묶음, 조합 미리보기 블록)에서 묶음 코드 */
export const groupCodeOf = (c) => c?.groupCode || c?.parentCode || (c?.code ? String(c.code).split('.')[0] : null);

/** 이 분류의 유리 색 이름 (그림 파일 이름 앞부분) */
export function glassOf(category) {
  const own = GLASS_BY_CODE[category?.code];
  if (own) return own;
  const group = groupCodeOf(category);
  return GLASS_LIGHT[group] ? group : nearestGlass(category?.color);
}
export const lightOf = (category) => GLASS_LIGHT[glassOf(category)];

/** 소분류마다 기본 사진 (styles/img/p, 출처는 lib/credits.js) */
export const PHOTO_BY_CODE = {
  'tap.tapping': 'wood', 'tap.keyboard': 'keyboard', 'tap.click': 'clock', 'tap.nail': 'nails', 'tap.glass': 'glass',
  'scratch.scratch': 'rope', 'scratch.brush': 'brush', 'scratch.mic': 'mic', 'scratch.fabric': 'tweed', 'scratch.comb': 'comb',
  'crinkle.plastic': 'foil', 'crinkle.paper': 'pages', 'crinkle.leaf': 'leaves', 'crinkle.foil': 'foil', 'crinkle.bubble': 'foil',
  'whisper.whisper': 'candle', 'whisper.breath': 'bed', 'whisper.massage': 'towel', 'whisper.mouth': 'cherries', 'whisper.ear': 'headphones',
  'slime.slime': 'honey', 'slime.wax': 'wax', 'slime.sand': 'sand', 'slime.squishy': 'honey',
  'cut.cut': 'scissors', 'cut.crunch': 'fries', 'cut.cook': 'pot', 'cut.ice': 'frost', 'cut.soap': 'wax',
  'rain.rain': 'rain', 'rain.water': 'stream', 'rain.sea': 'wave', 'rain.tent': 'tent', 'rain.thunder': 'thunder',
  'nature.wind': 'forest', 'nature.bird': 'bird', 'nature.fire': 'fire', 'nature.night': 'stars', 'nature.snow': 'snow',
  'place.cafe': 'coffee', 'place.street': 'crossing', 'place.travel': 'market', 'place.library': 'books', 'place.car': 'drive', 'place.plane': 'plane',
  'noise.color': 'clouds', 'noise.life': 'laundry', 'noise.bowl': 'candles', 'noise.radio': 'radio', 'noise.fan': 'clouds',
};
/** 관리자가 새로 만든 소분류·묶음 자체는 그 묶음의 대표 사진 */
export const PHOTO_BY_GROUP = {
  tap: 'wood', scratch: 'brush', crinkle: 'leaves', whisper: 'candle', slime: 'honey',
  cut: 'scissors', rain: 'rain', nature: 'forest', place: 'crossing', noise: 'clouds',
};
export const photoOf = (category) => PHOTO_BY_CODE[category?.code] || PHOTO_BY_GROUP[groupCodeOf(category)] || PHOTO_BY_GROUP[glassOf(category)];

/**
 * 두 줄 조합을 돌기 칸으로: 첫째 줄은 왼쪽부터 빈틈없이, 둘째 줄은 시작 시각에 가장 가까운 돌기에 (앞 블록과 겹치지 않게).
 * main·mix = [{ duration, repeat?, startSeconds? }]. 돌려주는 것 = { main: [{ item, x, n, start, length }], mix: [...], studs }
 */
export function comboLayout(main = [], mix = []) {
  let x = 0;
  let time = 0;
  const first = main.map((item) => {
    const length = item.duration * (item.repeat || 1);
    const n = studsOf(length);
    const placed = { item, x, n, start: time, length };
    x += n;
    time += length;
    return placed;
  });
  let end = 0;
  const second = [...mix].sort((a, b) => (a.startSeconds || 0) - (b.startSeconds || 0)).map((item) => {
    const length = item.duration * (item.repeat || 1);
    const n = studsOf(length);
    const at = Math.max(end, Math.round(studAt(first, item.startSeconds || 0)));
    end = at + n;
    return { item, x: at, n, start: item.startSeconds || 0, length };
  });
  return { main: first, mix: second, studs: Math.max(x, end) };
}

/** t초가 왼쪽에서 몇 칸째인지 (첫째 줄 블록 폭 기준, 줄이 끝난 뒤는 1분 = 한 칸) */
export function studAt(first, t) {
  for (const b of first) if (t < b.start + b.length) return b.x + ((t - b.start) / b.length) * b.n;
  const last = first[first.length - 1];
  return last ? last.x + last.n + (t - last.start - last.length) / STUD_SECONDS : t / STUD_SECONDS;
}
/** 왼쪽에서 s칸째가 몇 초인지 (studAt의 반대) */
export function timeAtStud(first, s) {
  for (const b of first) if (s < b.x + b.n) return b.start + ((s - b.x) / b.n) * b.length;
  const last = first[first.length - 1];
  return last ? last.start + last.length + (s - last.x - last.n) * STUD_SECONDS : s * STUD_SECONDS;
}

/** 선반에 블록 올리기: 폭 안에 들어가는 만큼 한 줄씩. size(b) = 그 블록 칸의 폭(px) */
export function packShelves(items, width, gap, size) {
  const rows = [];
  let used = 0;
  items.forEach((item) => {
    const w = Math.min(size(item), width);
    if (!rows.length || used + gap + w > width + 0.5) {
      rows.push([]);
      used = w;
    } else used += gap + w;
    rows[rows.length - 1].push(item);
  });
  return rows;
}
