import fs from 'fs';
import path from 'path';
import { GLASS_LIGHT, PHOTO_BY_CODE, PHOTO_BY_GROUP, comboLayout, glassOf, packShelves, photoOf, studAt, studsOf, timeAtStud } from './glass';

const IMG = path.join(__dirname, '../styles/img');

describe('유리 블록', () => {
  it('블록 길이 = 소리 길이: 1분이 돌기 한 칸, 아주 짧아도 한 칸', () => {
    expect([15, 60, 89, 90, 200, 240].map(studsOf)).toEqual([1, 1, 1, 2, 3, 4]);
    expect(studsOf(0)).toBe(1);
  });

  it('유리 색 = 트리거 묶음 (모닥불·바다처럼 사진과 안 어울리면 다른 색)', () => {
    expect(glassOf({ code: 'tap.tapping' })).toBe('tap');
    expect(glassOf({ code: 'nature.fire' })).toBe('cut');
    expect(glassOf({ code: 'rain.sea' })).toBe('place');
    expect(glassOf({ code: 'whisper', groupCode: 'whisper' })).toBe('whisper');
  });

  it('관리자가 새로 만든 트리거 묶음은 색이 가장 가까운 유리로, 사진도 있음', () => {
    expect(glassOf({ code: 'bubble.pop', color: '#FF8A3D' })).toBe('tap');
    expect(GLASS_LIGHT[glassOf({ code: 'bubble.pop' })]).toBeTruthy();
    expect(photoOf({ code: 'bubble.pop', color: '#FF8A3D' })).toBeTruthy();
    expect(photoOf({ code: 'tap.newone' })).toBe(PHOTO_BY_GROUP.tap);
  });

  it('쓰는 사진과 유리 그림이 모두 있음', () => {
    const photos = new Set(fs.readdirSync(path.join(IMG, 'p')));
    [...Object.values(PHOTO_BY_CODE), ...Object.values(PHOTO_BY_GROUP)].forEach((name) => expect(photos).toContain(`${name}.webp`));
    const glass = fs.readdirSync(path.join(IMG, 'b'));
    Object.keys(GLASS_LIGHT).forEach((name) => {
      expect(glass.some((f) => f.startsWith(`${name}_off`))).toBe(true);
      expect(glass.some((f) => f.startsWith(`${name}_on`))).toBe(true);
    });
  });

  it('두 줄 조합은 늘 돌기에 딱 맞고, 둘째 줄 블록은 겹치지 않음', () => {
    const { main, mix, studs } = comboLayout(
      [{ duration: 180 }, { duration: 200, repeat: 2 }],
      [{ duration: 180, startSeconds: 185 }, { duration: 120, startSeconds: 20 }, { duration: 60, startSeconds: 150 }]
    );
    expect(main.map((b) => [b.x, b.n])).toEqual([[0, 3], [3, 7]]);
    expect(mix.map((b) => [b.x, b.n])).toEqual([[0, 2], [3, 1], [4, 3]]);
    expect(studs).toBe(10);
  });

  it('몇 초 ↔ 몇 칸째는 서로 되돌릴 수 있음', () => {
    const { main } = comboLayout([{ duration: 200 }, { duration: 95 }, { duration: 15 }]);
    [0, 47, 199, 200, 260, 300, 309, 400].forEach((t) => expect(timeAtStud(main, studAt(main, t))).toBeCloseTo(t, 6));
  });

  it('선반: 폭 안에 들어가는 만큼 한 줄씩, 아주 긴 블록은 혼자 한 줄', () => {
    expect(packShelves([100, 100, 100, 400, 50], 250, 10, (w) => w)).toEqual([[100, 100], [100], [400], [50]]);
  });
});
