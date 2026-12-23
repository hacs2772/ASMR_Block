import type { PlaylistDetail, TrackItem } from '@/api/types';
import {
  autoTitle, boardLayout, compressRuns, cycleLength, findFreeStart, insertIndexAt, itemsFromDetail, mainLayout, previewAt,
  snapMixStart, soundBadge, studAtTime, timeOfStud, toSaveRequest, useEditor, type EditorBlock, type MainItem, type MixItem,
} from '@/store/editor';

const block = (id: number, duration: number): EditorBlock => ({
  id, title: `블록${id}`, duration, fileUrl: `http://x/${id}.mp3`, category: null, owned: true,
});
const main = (key: string, b: EditorBlock): MainItem => ({ key, block: b });
const mix = (key: string, b: EditorBlock, start: number): MixItem => ({ key, block: b, start });
const state = () => useEditor.getState();

beforeEach(() => state().initNew());

describe('나무판 첫째 줄 (웹 editorLogic.test.js와 같은 답)', () => {
  const items = [main('a', block(1, 180)), main('b', block(2, 240)), main('c', block(3, 2))];

  it('1분 = 돌기 한 칸, 블록이 빈틈없이 이어지고 아주 짧은 블록도 한 칸', () => {
    const l = mainLayout(items);
    expect(l.map((x) => x.start)).toEqual([0, 180, 420]);
    expect(l.map((x) => [x.x, x.n])).toEqual([[0, 3], [3, 4], [7, 1]]);
  });

  it('놓는 자리: 블록 가운데를 지나면 그 뒤', () => {
    expect(insertIndexAt(items, 1.4)).toBe(0);
    expect(insertIndexAt(items, 1.6)).toBe(1);
    expect(insertIndexAt(items, 999)).toBe(3);
    // 끌고 있는 블록은 빼고 계산
    expect(insertIndexAt(items, 999, 'a')).toBe(2);
  });
});

describe('둘째 줄: 다른 블록 위에 얹기 (웹과 같은 답)', () => {
  const rain = block(5, 180);

  it('비어 있으면 그대로, 겹치면 가장 가까운 빈자리', () => {
    const items = [mix('r1', block(1, 100), 100), mix('r2', block(1, 100), 400)];
    expect(findFreeStart(items, 50, 10)).toBe(10);
    expect(findFreeStart(items, 50, 150)).toBe(200);
    expect(findFreeStart(items, 50, 380)).toBe(350);
    expect(findFreeStart(items, 50, 150, 'r1')).toBe(150);
  });

  it('늘 돌기에 착: 첫째 줄 블록 폭 기준으로 그 칸의 시각', () => {
    const row = [main('a', block(1, 180)), main('b', block(2, 200))];
    expect(snapMixStart(1.4, 60, row, [])).toBe(60);
    expect(snapMixStart(-2, 60, row, [])).toBe(0);
    // 200초짜리 블록은 3칸 → 넷째 칸은 180 + 66.7초
    expect(snapMixStart(4, 60, row, [])).toBe(247);
    expect(timeOfStud(row, 3.2)).toBe(180);
    // 첫째 줄이 끝난 뒤는 1분에 한 칸
    expect(snapMixStart(8, 60, row, [])).toBe(500);
  });

  it('옆 블록에 붙이면 소리도 빈틈없이 이어짐', () => {
    const row = [main('a', block(1, 600))];
    const short = [mix('s', block(3, 160), 0)]; // 2분 40초 = 3칸
    expect(snapMixStart(3, 60, row, short)).toBe(160);
    const later = [mix('s', block(3, 160), 300)]; // 5칸째부터
    expect(snapMixStart(3, 100, row, later)).toBe(200);
    // 자기 자신은 빼고 봄
    expect(snapMixStart(1, 160, row, short, 's')).toBe(60);
  });

  it('시작 시각에 가장 가까운 돌기에 얹힘', () => {
    const l = boardLayout([main('a', block(1, 180))], [mix('x', rain, 125), mix('y', block(6, 60), 305)]);
    expect(l.mix.map((b) => [b.key, b.x, b.n])).toEqual([['x', 2, 3], ['y', 5, 1]]);
    expect(l.studs).toBe(6);
  });

  it('한 바퀴 = 첫째 줄과 둘째 줄 중 늦게 끝나는 쪽', () => {
    const s = { main: { volume: 1, items: [main('a', block(1, 180))] }, mix: { enabled: true, volume: 0.5, items: [mix('m', block(2, 240), 300)] } };
    expect(cycleLength(s)).toBe(540);
    expect(cycleLength({ ...s, mix: { ...s.mix, enabled: false } })).toBe(180);
  });
});

describe('저장 형식', () => {
  it('이어진 같은 블록은 반복으로 묶고, 둘째 줄은 시작 시각 순', () => {
    const rain = block(1, 180);
    expect(compressRuns([main('a', rain), main('b', rain), main('c', block(2, 60)), main('d', rain)]))
      .toEqual([{ blockId: 1, repeat: 2 }, { blockId: 2, repeat: 1 }, { blockId: 1, repeat: 1 }]);

    state().setTitle(' 밤 ');
    state().setListenMinutes(480);
    state().addMain(rain);
    state().addMain(rain);
    state().addMix(block(3, 60), 500);
    state().addMix(block(4, 60), 30);
    expect(toSaveRequest(state())).toEqual({
      title: '밤', description: null, isPublic: false, listenMinutes: 480,
      main: { volume: 1, items: [{ blockId: 1, repeat: 2 }] },
      mix: { volume: 0.5, items: [{ blockId: 4, repeat: 1, startSeconds: 30 }, { blockId: 3, repeat: 1, startSeconds: 500 }] },
    });

    // 얹은 블록이 없으면 둘째 줄 자체를 안 보냄
    state().mix.items.forEach((i) => state().remove(i.key));
    expect(toSaveRequest(state()).mix).toBeNull();
  });

  it('불러오면 반복은 블록 여러 개로 펼침', () => {
    const item = (blockId: number, duration: number, repeat: number, startSeconds: number | null): TrackItem => ({
      position: 1, blockId, title: 't', fileUrl: null, owned: true, price: 0, duration, repeat, startSeconds,
      totalDuration: duration * repeat, playable: true, category: null, design: null,
    });
    const { main: m, mix: x } = itemsFromDetail({
      main: { role: 'MAIN', volume: 1, duration: 540, items: [item(1, 180, 3, null)] },
      mix: { role: 'MIX', volume: 0.4, duration: 400, items: [item(2, 100, 2, 200)] },
    } as Pick<PlaylistDetail, 'main' | 'mix'>);
    expect(m.map((i) => i.block.id)).toEqual([1, 1, 1]);
    expect(x.map((i) => i.start)).toEqual([200, 300]);
  });
});

describe('블록마다 소리 위치·크기 (V29, 웹 editorLogic.test.js와 같은 답)', () => {
  it('위치·크기가 다르면 같은 블록이어도 반복으로 묶지 않음, 기본값이면 칸을 안 붙임', () => {
    const b = block(1, 60);
    expect(compressRuns([
      { key: 'a', block: b }, { key: 'b', block: b, pan: 0, volume: 100 }, { key: 'c', block: b, pan: -100 }, { key: 'd', block: b, pan: -100 },
      { key: 'e', block: b, volume: 70 },
    ])).toEqual([
      { blockId: 1, repeat: 2 }, { blockId: 1, repeat: 2, pan: -100 }, { blockId: 1, repeat: 1, volume: 70 },
    ]);
  });
  it('블록 위 표시', () => {
    expect(soundBadge({})).toBeNull();
    expect(soundBadge({ pan: -100 })).toBe('L');
    expect(soundBadge({ pan: 100, volume: 70 })).toBe('R 70%');
    expect(soundBadge({ volume: 130 })).toBe('130%');
  });
  it('불러오기·저장·편집 중 듣기 크기·복제', () => {
    const item: TrackItem = {
      position: 1, blockId: 2, title: 't', fileUrl: null, owned: true, price: 0, duration: 100, repeat: 2, startSeconds: 0,
      totalDuration: 200, playable: true, category: null, design: null, pan: 100, volume: 40,
    };
    const { mix: x } = itemsFromDetail({
      main: { role: 'MAIN', volume: 1, duration: 0, items: [] },
      mix: { role: 'MIX', volume: 0.5, duration: 200, items: [item] },
    } as unknown as Pick<PlaylistDetail, 'main' | 'mix'>);
    expect(x.map((i) => [i.start, i.pan, i.volume])).toEqual([[0, 100, 40], [100, 100, 40]]);

    const key = state().addMain(block(5, 60));
    state().setSound(key, { pan: -100 });
    state().setSound(key, { volume: 130 });
    state().duplicate(key);
    expect(toSaveRequest(state()).main.items).toEqual([{ blockId: 5, repeat: 2, pan: -100, volume: 130 }]);
    expect(previewAt(state(), 10).main?.volume).toBe(130);
    expect(state().isModified).toBe(true);
  });
});

describe('편집 동작', () => {
  it('복제: 첫째 줄은 바로 옆에, 둘째 줄은 바로 뒤 빈자리에', () => {
    const key = state().addMain(block(1, 180));
    state().addMain(block(2, 60));
    state().duplicate(key);
    expect(state().main.items.map((i) => i.block.id)).toEqual([1, 1, 2]);
    expect(state().selected?.key).toBe(state().main.items[1].key);

    const m = state().addMix(block(3, 100), 0);
    state().addMix(block(4, 50), 100);
    state().duplicate(m);
    expect(state().mix.items.map((i) => [i.block.id, i.start])).toEqual([[3, 0], [4, 100], [3, 150]]);
  });

  it('둘째 줄 10초 옮기기: 옆 블록과 겹치거나 0초보다 앞이면 못 감', () => {
    const a = state().addMix(block(1, 100), 0);
    state().addMix(block(2, 100), 105);
    expect(state().nudge(a, -10)).toBe(false);
    expect(state().nudge(a, 10)).toBe(false);
    expect(state().nudge(a, 5)).toBe(true);
    expect(state().mix.items[0].start).toBe(5);
  });

  it('순서 바꾸기와 빼기', () => {
    const a = state().addMain(block(1, 60));
    state().addMain(block(2, 60));
    state().moveMain(a, 5);
    expect(state().main.items.map((i) => i.block.id)).toEqual([2, 1]);
    state().select({ row: 'main', key: a });
    state().remove(a);
    expect(state().selected).toBeNull();
    expect(state().main.items).toHaveLength(1);
  });

  it('첫째 줄 ↔ 둘째 줄로 옮기기: 소리 위치·크기는 따라가고, 겹치면 빈자리로', () => {
    const a = state().addMain(block(1, 60));
    state().addMain(block(2, 120));
    state().addMix(block(3, 60), 0);
    state().setSound(a, { pan: -100, volume: 70 });
    state().mainToMix(a, 0);
    expect(state().main.items.map((i) => i.block.id)).toEqual([2]);
    expect(state().mix.items.map((i) => [i.block.id, i.start, i.pan, i.volume])).toEqual([[3, 0, undefined, undefined], [1, 60, -100, 70]]);
    state().mixToMain(a, 1);
    expect(state().main.items.map((i) => [i.key, i.pan, i.volume])).toEqual([[state().main.items[0].key, undefined, undefined], [a, -100, 70]]);
    expect(state().mix.items).toHaveLength(1);
    // 옮긴 블록은 새로 끼운 게 아니라서 내려앉는 움직임을 다시 하지 않음
    expect(state().added).not.toBe(a);
  });
});

describe('전체 듣기와 자동 이름', () => {
  it('t초에 틀 블록과 위치: 첫째 줄은 이어서, 둘째 줄은 놓인 시간에만', () => {
    const a = block(1, 100);
    const b = block(2, 50);
    const s = {
      main: { volume: 1, items: [main('a', a), main('b', b)] },
      mix: { enabled: true, volume: 0.5, items: [mix('m', block(3, 30), 120)] },
    };
    expect(previewAt(s, 10)).toEqual({ main: { key: 'a', block: a, offset: 10, volume: 100 }, mix: null });
    const at = previewAt(s, 130);
    expect(at.main).toEqual({ key: 'b', block: b, offset: 30, volume: 100 });
    expect(at.mix?.key).toBe('m');
    expect(at.mix?.offset).toBe(10);
    expect(previewAt(s, 200)).toEqual({ main: null, mix: null });
    expect(previewAt({ ...s, mix: { ...s.mix, enabled: false } }, 130).mix).toBeNull();
  });

  it('재생 불빛은 블록 폭을 따라감', () => {
    expect(studAtTime([main('a', block(1, 120))], 60)).toBe(1);
    expect(studAtTime([main('a', block(1, 20))], 10)).toBe(0.5);
  });

  it('이름을 안 적으면 자동으로', () => {
    expect(autoTitle({ main: { volume: 1, items: [] } })).toBe('새 조합');
    expect(autoTitle({ main: { volume: 1, items: [main('a', block(1, 60)), main('b', block(1, 60))] } })).toBe('블록1 조합');
    expect(autoTitle({ main: { volume: 1, items: [main('a', block(1, 60)), main('b', block(2, 60)), main('c', block(3, 60))] } }))
      .toBe('블록1 외 2개');
  });
});
