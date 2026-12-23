import {
  autoTitle, boardLayout, compressRuns, cycleLength, findFreeStart, insertIndexAt, itemsFromDetail, mainLayout,
  previewAt, snapMixStart, soundBadge, studAtTime, tiltFor, timeOfStud, toSaveRequest,
} from './editorLogic';

const block = (id, duration, title = `블록${id}`) => ({ id, duration, title, fileUrl: null, category: null, owned: true });
const m = (key, b) => ({ key, block: b });
const mx = (key, b, start) => ({ key, block: b, start });

describe('첫째 줄', () => {
  const items = [m('a', block(1, 180)), m('b', block(2, 240)), m('c', block(3, 2))];

  it('1분 = 돌기 한 칸, 블록이 빈틈없이 이어지고 아주 짧은 블록도 한 칸', () => {
    const l = mainLayout(items);
    expect(l.map((x) => x.start)).toEqual([0, 180, 420]);
    expect(l.map((x) => [x.x, x.n])).toEqual([[0, 3], [3, 4], [7, 1]]);
  });

  it('놓는 자리: 블록 가운데를 지나면 그 뒤', () => {
    expect(insertIndexAt(items, 1.4)).toBe(0);
    expect(insertIndexAt(items, 1.6)).toBe(1);
    expect(insertIndexAt(items, 999)).toBe(3);
    // 끄는 블록 자신은 빼고 셈
    expect(insertIndexAt(items, 999, 'a')).toBe(2);
  });

  it('이어진 같은 블록은 반복으로 묶어 저장', () => {
    const b = block(9, 60);
    expect(compressRuns([m('1', b), m('2', b), m('3', block(1, 60)), m('4', b)]))
      .toEqual([{ blockId: 9, repeat: 2 }, { blockId: 1, repeat: 1 }, { blockId: 9, repeat: 1 }]);
  });
});

describe('레이어드(둘째 줄)', () => {
  const rain = block(5, 180);
  const mixItems = [mx('r1', rain, 120)];

  it('겹치면 가장 가까운 빈자리로', () => {
    expect(findFreeStart(mixItems, 180, 200)).toBe(300);
    expect(findFreeStart(mixItems, 60, 30)).toBe(30);
  });

  it('늘 돌기에 착: 첫째 줄 블록 폭 기준으로 그 칸의 시각', () => {
    const main = [m('a', block(1, 180)), m('b', block(2, 200))];
    expect(snapMixStart(1.4, 60, main, [])).toBe(60);
    expect(snapMixStart(-2, 60, main, [])).toBe(0);
    // 200초짜리 블록은 3칸 → 넷째 칸은 180 + 66.7초
    expect(snapMixStart(4, 60, main, [])).toBe(247);
    expect(timeOfStud(main, 3.2)).toBe(180);
    // 첫째 줄이 끝난 뒤는 1분에 한 칸
    expect(snapMixStart(8, 60, main, [])).toBe(500);
  });

  it('옆 블록에 붙이면 소리도 빈틈없이 이어짐', () => {
    const main = [m('a', block(1, 600))];
    const short = [mx('s', block(3, 160), 0)]; // 2분 40초 = 3칸
    expect(snapMixStart(3, 60, main, short)).toBe(160);
    const later = [mx('s', block(3, 160), 300)]; // 5칸째부터
    expect(snapMixStart(3, 100, main, later)).toBe(200);
    // 자기 자신은 빼고 봄
    expect(snapMixStart(1, 160, main, short, 's')).toBe(60);
  });

  it('둘째 줄은 시작 시각에 가장 가까운 돌기에 얹힘', () => {
    const { mix, studs } = boardLayout([m('a', block(1, 180))], [mx('x', block(5, 180), 125), mx('y', block(6, 60), 305)]);
    expect(mix.map((b) => [b.key, b.x, b.n])).toEqual([['x', 2, 3], ['y', 5, 1]]);
    expect(studs).toBe(6);
  });

  it('한 바퀴 = 첫째 줄과 둘째 줄 중 늦게 끝나는 쪽', () => {
    const state = { main: { items: [m('a', block(1, 180))] }, mix: { enabled: true, items: [mx('x', rain, 120)] } };
    expect(cycleLength(state)).toBe(300);
    expect(cycleLength({ ...state, mix: { enabled: false, items: state.mix.items } })).toBe(180);
  });
});

describe('저장 · 불러오기', () => {
  it('서버 형식으로 바꾸고, 불러올 때 반복은 블록 여러 개로 펼침', () => {
    const detail = {
      main: { items: [{ blockId: 3, title: '숲속 바람', duration: 180, repeat: 3, category: null }] },
      mix: { items: [{ blockId: 1, title: '빗소리', duration: 180, repeat: 2, startSeconds: 120, category: null }] },
    };
    const { main, mix } = itemsFromDetail(detail);
    expect(main).toHaveLength(3);
    expect(mix.map((i) => i.start)).toEqual([120, 300]);
    const req = toSaveRequest({
      title: ' 내 조합 ', isPublic: true, listenMinutes: 60,
      main: { volume: 1, items: main }, mix: { enabled: true, volume: 0.5, items: mix },
    });
    expect(req.title).toBe('내 조합');
    expect(req.description).toBeNull();
    // 소개(오늘 밤 조합의 한 줄 등)는 웹에서 고쳐 저장해도 지워지지 않음
    expect(toSaveRequest({ title: 'a', description: ' 비 오는 날 카페 ', main: { volume: 1, items: main }, mix: { enabled: false, items: [] } }).description).toBe('비 오는 날 카페');
    expect(req.main.items).toEqual([{ blockId: 3, repeat: 3 }]);
    expect(req.mix.items).toEqual([{ blockId: 1, repeat: 1, startSeconds: 120 }, { blockId: 1, repeat: 1, startSeconds: 300 }]);
  });

  it('이름이 없으면 "첫 블록 외 N개"', () => {
    const items = [m('a', block(1, 60, '탭핑')), m('b', block(2, 60)), m('c', block(1, 60, '탭핑'))];
    expect(autoTitle({ main: { items } })).toBe('탭핑 외 1개');
    expect(autoTitle({ main: { items: [] } })).toBe('나만의 조합');
  });
});

describe('움직임', () => {
  it('재생 불빛은 블록 폭을 따라감', () => {
    expect(studAtTime([m('a', block(1, 120))], 60)).toBe(1);
    expect(studAtTime([m('a', block(1, 20))], 10)).toBe(0.5);
  });
  it('끄는 블록은 최대 ±9도까지만 기움', () => {
    expect(tiltFor(3)).toBeGreaterThan(0);
    expect(tiltFor(-300)).toBe(-9);
    expect(tiltFor(0)).toBe(0);
  });
});

describe('블록마다 소리 위치·크기 (V29, 앱 editor.test.ts와 같은 답)', () => {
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
  it('불러오기·저장·편집 중 듣기 크기', () => {
    const { mix: x } = itemsFromDetail({
      main: { items: [] },
      mix: { items: [{ blockId: 2, title: 't', duration: 100, repeat: 2, startSeconds: 0, pan: 100, volume: 40 }] },
    });
    expect(x.map((i) => [i.start, i.pan, i.volume])).toEqual([[0, 100, 40], [100, 100, 40]]);
    const state = {
      title: 'x', isPublic: false, listenMinutes: 0,
      main: { volume: 1, items: [{ key: 'a', block: block(5, 60), pan: -100, volume: 130 }, { key: 'b', block: block(5, 60), pan: -100, volume: 130 }] },
      mix: { enabled: true, volume: 0.5, items: x },
    };
    expect(toSaveRequest(state).main.items).toEqual([{ blockId: 5, repeat: 2, pan: -100, volume: 130 }]);
    expect(toSaveRequest(state).mix.items[0]).toEqual({ blockId: 2, repeat: 1, startSeconds: 0, pan: 100, volume: 40 });
    expect(previewAt(state, 10).main.volume).toBe(130);
    expect(previewAt(state, 10).mix.volume).toBe(40);
  });
});
