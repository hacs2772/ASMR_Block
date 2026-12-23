import { create } from 'zustand';
import { boardLayout, findFreeStart, fitsAt, itemsFromDetail, newKey, snapMixStart } from '../lib/editorLogic';

/**
 * 조합 만들기(웹) 상태 — 앱 편집기와 같은 모양: 나무판에 끼운 첫째 줄 + 그 위에 얹은 둘째 줄
 * main.items: [{ key, block }]  /  mix.items: [{ key, block, start }]
 * 계산은 lib/editorLogic.js (jest 테스트)
 */
const initialState = () => ({
  playlistId: null,
  title: '',
  description: '', // 웹에서는 안 고치지만, 저장할 때 지워지지 않게 그대로 다시 보냄 (오늘 밤 조합의 한 줄 등)
  isPublic: false,
  isCopy: false, // 남의 조합을 담아 온 복사본 (공개로 못 바꿈)
  listenMinutes: 0,
  main: { volume: 1, items: [] },
  mix: { enabled: true, volume: 0.5, items: [] },
  selected: null, // { row: 'main' | 'mix', key }
  mixTarget: null, // 블록 위 빈 곳을 눌러 정한 "여기에 얹기" 시각(초)
  pop: null, // 방금 옮겨 놓은 블록 { key, at } (딸깍 튀어 오름)
  isModified: false,
  guest: false, // 로그인 전에 쌓던 것 (로그인하고 돌아와도 그대로)
});

const sortMix = (items) => [...items].sort((a, b) => a.start - b.start);

const useEditorStore = create((set, get) => ({
  ...initialState(),

  initNew: (guest = false) => set({ ...initialState(), guest }),
  load: (p) => {
    const { main, mix } = itemsFromDetail(p);
    set({
      ...initialState(),
      playlistId: p.id,
      title: p.title,
      description: p.description ?? '',
      isPublic: p.isPublic,
      isCopy: !!p.collect?.sourcePlaylistId,
      listenMinutes: p.listenMinutes ?? 0,
      main: { volume: p.main?.volume ?? 1, items: main },
      mix: { enabled: true, volume: p.mix?.volume ?? 0.5, items: mix },
    });
  },

  /** 로그인 전에 쌓던 것을 내 것으로 (담지 못한 블록은 내 것이 아님으로 표시) */
  claim: (ownedIds) => set((s) => {
    const own = (i) => ({ ...i, block: { ...i.block, owned: ownedIds.has(i.block.id) } });
    return { guest: false, main: { ...s.main, items: s.main.items.map(own) }, mix: { ...s.mix, items: s.mix.items.map(own) } };
  }),

  setTitle: (title) => set({ title, isModified: true }),
  setIsPublic: (isPublic) => set({ isPublic, isModified: true }),
  setListenMinutes: (listenMinutes) => set({ listenMinutes, isModified: true }),

  addMain: (block, index) => {
    const key = newKey();
    set((s) => {
      const items = [...s.main.items];
      items.splice(index ?? items.length, 0, { key, block });
      return { main: { ...s.main, items }, isModified: true };
    });
    return key;
  },
  addMix: (block, start) => {
    const key = newKey();
    set((s) => ({
      mix: { ...s.mix, items: sortMix([...s.mix.items, { key, block, start: findFreeStart(s.mix.items, block.duration, start) }]) },
      mixTarget: null,
      isModified: true,
    }));
    return key;
  },
  moveMain: (key, index) => set((s) => {
    const from = s.main.items.findIndex((i) => i.key === key);
    if (from < 0) return {};
    const items = [...s.main.items];
    const [item] = items.splice(from, 1);
    items.splice(Math.max(0, Math.min(index, items.length)), 0, item);
    return { main: { ...s.main, items }, pop: { key, at: Date.now() }, isModified: true };
  }),
  moveMix: (key, start) => set((s) => {
    const item = s.mix.items.find((i) => i.key === key);
    if (!item) return {};
    const placed = findFreeStart(s.mix.items, item.block.duration, start, key);
    return { mix: { ...s.mix, items: sortMix(s.mix.items.map((i) => (i.key === key ? { ...i, start: placed } : i))) }, pop: { key, at: Date.now() }, isModified: true };
  }),
  /** 첫째 줄 블록을 다른 블록 위에 얹기 (소리 위치·크기는 그대로) */
  mainToMix: (key, start) => set((s) => {
    const item = s.main.items.find((i) => i.key === key);
    if (!item) return {};
    return {
      main: { ...s.main, items: s.main.items.filter((i) => i.key !== key) },
      mix: { ...s.mix, items: sortMix([...s.mix.items, { ...item, start: findFreeStart(s.mix.items, item.block.duration, start) }]) },
      pop: { key, at: Date.now() },
      isModified: true,
    };
  }),
  /** 얹어 둔 블록을 첫째 줄로 내리기 */
  mixToMain: (key, index) => set((s) => {
    const found = s.mix.items.find((i) => i.key === key);
    if (!found) return {};
    const { start, ...item } = found;
    const items = [...s.main.items];
    items.splice(Math.max(0, Math.min(index, items.length)), 0, item);
    return { main: { ...s.main, items }, mix: { ...s.mix, items: s.mix.items.filter((i) => i.key !== key) }, pop: { key, at: Date.now() }, isModified: true };
  }),
  duplicate: (key) => set((s) => {
    const index = s.main.items.findIndex((i) => i.key === key);
    if (index >= 0) {
      const copy = { ...s.main.items[index], key: newKey() };
      const items = [...s.main.items];
      items.splice(index + 1, 0, copy);
      return { main: { ...s.main, items }, selected: { row: 'main', key: copy.key }, isModified: true };
    }
    const item = s.mix.items.find((i) => i.key === key);
    if (!item) return {};
    const copy = { ...item, key: newKey(), start: findFreeStart(s.mix.items, item.block.duration, item.start + item.block.duration) };
    return { mix: { ...s.mix, items: sortMix([...s.mix.items, copy]) }, selected: { row: 'mix', key: copy.key }, isModified: true };
  }),
  nudge: (key, delta) => {
    const s = get();
    const item = s.mix.items.find((i) => i.key === key);
    if (!item) return;
    const next = Math.max(0, item.start + delta);
    if (next === item.start || !fitsAt(s.mix.items, next, item.block.duration, key)) return;
    set({ mix: { ...s.mix, items: sortMix(s.mix.items.map((i) => (i.key === key ? { ...i, start: next } : i))) }, isModified: true });
  },
  /** 화살표 키로 한 칸씩: 첫째 줄은 옆 블록과 자리 바꾸기, 둘째 줄은 옆 돌기로 */
  step: (key, side) => {
    const s = get();
    const index = s.main.items.findIndex((i) => i.key === key);
    if (index >= 0) {
      if (index + side >= 0 && index + side < s.main.items.length) s.moveMain(key, index + side);
      return;
    }
    const at = boardLayout(s.main.items, s.mix.items).mix.find((b) => b.key === key);
    if (at) s.moveMix(key, snapMixStart(at.x + side, at.length, s.main.items, s.mix.items, key));
  },
  /** 이 블록만의 소리 위치·크기 (V29) */
  setSound: (key, sound) => set((s) => {
    const patch = (i) => (i.key === key ? { ...i, ...sound } : i);
    return { main: { ...s.main, items: s.main.items.map(patch) }, mix: { ...s.mix, items: s.mix.items.map(patch) }, isModified: true };
  }),
  remove: (key) => set((s) => ({
    main: { ...s.main, items: s.main.items.filter((i) => i.key !== key) },
    mix: { ...s.mix, items: s.mix.items.filter((i) => i.key !== key) },
    selected: s.selected?.key === key ? null : s.selected,
    isModified: true,
  })),
  select: (selected) => set({ selected, mixTarget: null }),
  setMixTarget: (mixTarget) => set({ mixTarget, selected: null }),
  setMixVolume: (volume) => set((s) => ({ mix: { ...s.mix, volume }, isModified: true })),
  markSaved: (playlistId) => set({ playlistId, isModified: false }),
}));

export default useEditorStore;
