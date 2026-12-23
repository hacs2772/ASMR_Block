/**
 * 조합 만들기(웹) 계산 — 앱 mobile/src/store/editor.ts와 같은 규칙 (순수 함수, jest로 테스트)
 * - 첫째 줄(main): 블록이 빈틈없이 딸깍 이어짐
 * - 둘째 줄(mix = 레이어드, 선택): 첫째 줄 블록 위 돌기에 얹음. 사이사이는 빈칸, 겹침 금지
 * - 블록 길이 = 소리 길이 (1분 = 돌기 한 칸, 짧아도 한 칸). 자리는 모두 돌기 칸으로 셈 (lib/glass.js)
 */

import i18n from '../locales';
import { listenLabel } from './blocks';
import { comboLayout, studAt, studsOf, timeAtStud } from './glass';

export const MAX_TOTAL_SECONDS = 10 * 60 * 60;
export const MAX_REPEAT = 200;
/** 얼마나 들을까요 (0 = 한 바퀴만). 이름은 listenOptionLabel로 (지금 언어) */
export const LISTEN_OPTIONS = [0, 30, 60, 180, 480].map((minutes) => ({ minutes }));
export const listenOptionLabel = (minutes) => (minutes === 0 ? i18n.t('time.onceAround') : listenLabel(minutes));

let counter = 0;
export const newKey = () => `b${Date.now().toString(36)}${(counter++).toString(36)}`;

/** 내 블록함 블록 / 서버 트랙 항목 → 편집기 블록 */
export const editorBlockOf = (b) => ({
  id: b.id ?? b.blockId, title: b.title, duration: b.duration, fileUrl: b.fileUrl || b.previewUrl, category: b.category, owned: b.owned ?? true,
  design: b.design || null,
});

/** 블록 소리 위치·크기 고르기 (V29, 앱 store/editor.ts와 같음). item.pan(-100 왼쪽 ~ 100 오른쪽)·item.volume(%) */
export const PAN_OPTIONS = [
  { value: -100, key: 'left' },
  { value: 0, key: 'center' },
  { value: 100, key: 'right' },
];
export const VOLUME_OPTIONS = [40, 70, 100, 130];
export const panOf = (item) => item.pan ?? 0;
export const volumeOf = (item) => item.volume ?? 100;
/** 블록 위 작은 표시: "L" · "R 70%" · "130%" (기본이면 null) */
export function soundBadge(item) {
  const pan = panOf(item);
  const volume = volumeOf(item);
  const parts = [pan < 0 ? 'L' : pan > 0 ? 'R' : '', volume !== 100 ? `${volume}%` : ''].filter(Boolean);
  return parts.length ? parts.join(' ') : null;
}
/** 저장할 때·불러올 때: 기본값이면 칸을 붙이지 않음 */
const soundFields = (item) => ({
  ...(panOf(item) !== 0 ? { pan: panOf(item) } : {}),
  ...(volumeOf(item) !== 100 ? { volume: volumeOf(item) } : {}),
});

/**
 * 나무판 위 자리: { main: [{ key, x, n, start, length }], mix: [...], studs }.
 * x·n = 왼쪽에서 몇 칸째·몇 칸짜리, start·length = 몇 초부터·몇 초 동안
 */
export function boardLayout(mainItems, mixItems = []) {
  const { main, mix, studs } = comboLayout(
    mainItems.map((i) => ({ key: i.key, duration: i.block.duration })),
    mixItems.map((i) => ({ key: i.key, duration: i.block.duration, startSeconds: i.start })),
  );
  const place = (b) => ({ key: b.item.key, x: b.x, n: b.n, start: b.start, length: b.length });
  return { main: main.map(place), mix: mix.map(place), studs };
}
export const mainLayout = (items) => boardLayout(items).main;

export const mainLength = (items) => items.reduce((t, i) => t + i.block.duration, 0);
export const mixEnd = (items, excludeKey) =>
  items.reduce((end, i) => (i.key === excludeKey ? end : Math.max(end, i.start + i.block.duration)), 0);

/** 한 바퀴 길이 = max(첫째 줄 길이, 둘째 줄 마지막 블록이 끝나는 시각) */
export const cycleLength = ({ main, mix }) => Math.max(mainLength(main.items), mix.enabled ? mixEnd(mix.items) : 0);

export function fitsAt(items, start, length, excludeKey) {
  return start >= 0 && items.every((i) => i.key === excludeKey || start + length <= i.start || start >= i.start + i.block.duration);
}

/** 원하는 자리가 막혀 있으면 가장 가까운 빈자리 */
export function findFreeStart(items, length, desired, excludeKey) {
  const target = Math.max(0, Math.round(desired));
  if (fitsAt(items, target, length, excludeKey)) return target;
  const candidates = items
    .filter((i) => i.key !== excludeKey)
    .flatMap((i) => [i.start + i.block.duration, i.start - length])
    .filter((c) => fitsAt(items, c, length, excludeKey));
  if (candidates.length === 0) return mixEnd(items, excludeKey);
  return candidates.reduce((best, c) => (Math.abs(c - target) < Math.abs(best - target) ? c : best));
}

/**
 * 둘째 줄에 놓을 시각: 블록 왼쪽 끝이 닿은 돌기에 착. 옆 블록에 붙여 놓으면 소리도 빈틈없이 이어지게 그 블록이 끝나는 시각,
 * 겹치면 가장 가까운 빈자리. stud = 왼쪽에서 몇 칸째 (소수)
 */
export function snapMixStart(stud, length, mainItems, mixItems, excludeKey) {
  const others = mixItems.filter((i) => i.key !== excludeKey);
  const { main, mix } = boardLayout(mainItems, others);
  const at = Math.max(0, Math.round(stud));
  const before = mix.find((b) => b.x + b.n === at);
  const after = mix.find((b) => b.x === at + studsOf(length));
  const start = before ? before.start + before.length : after ? after.start - length : timeAtStud(main, at);
  return findFreeStart(others, length, start);
}
/** 첫째 줄 기준으로 그 돌기가 몇 초인지 (둘째 줄 빈 곳을 눌러 "여기에 얹기") */
export const timeOfStud = (items, stud) => Math.max(0, Math.round(timeAtStud(mainLayout(items), Math.max(0, Math.round(stud)))));

/** 첫째 줄 stud칸째에 놓으면 몇 번째 자리인지 (블록 가운데보다 오른쪽이면 그 뒤) */
export function insertIndexAt(items, stud, excludeKey) {
  return mainLayout(items.filter((i) => i.key !== excludeKey)).filter((l) => l.x + l.n / 2 < stud).length;
}

/** 이어진 같은 블록(소리 위치·크기도 같을 때)은 반복 1개로 묶어서 보냄 */
export function compressRuns(items) {
  const runs = [];
  items.forEach((item) => {
    const last = runs[runs.length - 1];
    const same = last && last.blockId === item.block.id && panOf(last) === panOf(item) && volumeOf(last) === volumeOf(item);
    if (same && last.repeat < MAX_REPEAT) last.repeat += 1;
    else runs.push({ blockId: item.block.id, repeat: 1, ...soundFields(item) });
  });
  return runs;
}

export function toSaveRequest(state) {
  const hasMix = state.mix.enabled && state.mix.items.length > 0;
  return {
    title: state.title.trim(),
    description: state.description?.trim() || null,
    isPublic: state.isPublic,
    listenMinutes: state.listenMinutes,
    main: { volume: state.main.volume, items: compressRuns(state.main.items) },
    mix: hasMix ? {
      volume: state.mix.volume,
      items: [...state.mix.items].sort((a, b) => a.start - b.start).map((i) => ({ blockId: i.block.id, repeat: 1, startSeconds: i.start, ...soundFields(i) })),
    } : null,
  };
}

/** 저장된 반복(repeat)은 편집기에서는 블록 여러 개로 펼침 */
export function itemsFromDetail(p) {
  const main = (p.main?.items || []).flatMap((i) => Array.from({ length: i.repeat }, () => ({ key: newKey(), block: editorBlockOf(i), ...soundFields(i) })));
  const mix = (p.mix?.items || []).flatMap((i) =>
    Array.from({ length: i.repeat }, (_, n) => ({ key: newKey(), block: editorBlockOf(i), start: (i.startSeconds || 0) + n * i.duration, ...soundFields(i) })));
  return { main, mix };
}

/** 이름을 안 적으면: "숲속 바람 외 2개" */
export function autoTitle(state) {
  const first = state.main.items[0]?.block.title;
  if (!first) return i18n.t('editor.autoTitleEmpty');
  const others = new Set(state.main.items.map((i) => i.block.id)).size - 1;
  return others > 0 ? i18n.t('editor.autoTitle', { first, count: others }) : first;
}

/** t초에 각 줄에서 어느 블록을 몇 초부터 틀어야 하는지 */
export function previewAt(state, t) {
  const layout = mainLayout(state.main.items);
  const i = layout.findIndex((l) => t >= l.start && t < l.start + l.length);
  const main = i >= 0
    ? { key: layout[i].key, block: state.main.items[i].block, offset: t - layout[i].start, volume: volumeOf(state.main.items[i]) }
    : null;
  const m = state.mix.enabled ? state.mix.items.find((x) => t >= x.start && t < x.start + x.block.duration) : undefined;
  return { main, mix: m ? { key: m.key, block: m.block, offset: t - m.start, volume: volumeOf(m) } : null };
}

/** t초가 왼쪽에서 몇 칸째인지 (재생 불빛 자리) */
export const studAtTime = (items, t) => studAt(mainLayout(items), t);

/** 끄는 블록 기울기: 옆으로 움직인 만큼, 최대 ±9도 */
export const tiltFor = (dx) => Math.max(-9, Math.min(9, Math.round(dx * 8) / 10));
