/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import * as app from '@/lib/glass';
import { photoImages } from '@/components/brand/glassImages';
import { triggerColor } from '@/theme';

/** 웹 lib/glass.js를 그대로 읽어서 실행 (같은 입력 → 같은 답) */
const source = readFileSync(join(__dirname, '../../frontend/src/lib/glass.js'), 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export /gm, '');
const names = ['studsOf', 'GLASS_LIGHT', 'groupCodeOf', 'glassOf', 'lightOf', 'PHOTO_BY_CODE', 'PHOTO_BY_GROUP', 'photoOf', 'comboLayout', 'studAt', 'timeAtStud', 'packShelves'];
const web = new Function('TRIGGER_COLOR', `${source}\nreturn { ${names.join(', ')} };`)(triggerColor) as typeof app;

describe('유리 블록 규칙 (웹 lib/glass.js와 같은 답)', () => {
  it('색·사진 표가 같음', () => {
    expect(app.GLASS_LIGHT).toEqual(web.GLASS_LIGHT);
    expect(app.PHOTO_BY_CODE).toEqual(web.PHOTO_BY_CODE);
    expect(app.PHOTO_BY_GROUP).toEqual(web.PHOTO_BY_GROUP);
  });

  it('분류마다 유리 색·사진이 같고, 기본 사진 파일이 앱에 다 있음', () => {
    const cases: app.GlassCategory[] = [
      ...Object.keys(app.PHOTO_BY_CODE).map((code) => ({ code, groupCode: code.split('.')[0] })),
      ...Object.keys(app.PHOTO_BY_GROUP).map((code) => ({ code })),
      { code: 'animal.cat', groupCode: 'animal', color: '#FFAA33' }, { code: 'new', color: '#3355ff' }, { code: null, color: null }, null, undefined,
    ];
    for (const c of cases) {
      expect(app.glassOf(c)).toBe(web.glassOf(c));
      expect(app.photoOf(c)).toBe(web.photoOf(c));
      expect(photoImages[app.photoOf(c)]).toBeDefined();
    }
    const files = readdirSync(join(__dirname, '../assets/glass/p')).map((f) => f.replace('.webp', '')).sort();
    expect(Object.keys(photoImages).sort()).toEqual(files);
    for (const g of Object.keys(app.GLASS_LIGHT)) for (const s of ['off', 'on']) for (const p of ['l', 's', 'r', '1', '2', '3']) {
      expect(existsSync(join(__dirname, `../assets/glass/b/${g}_${s}_${p}.webp`))).toBe(true);
    }
  });

  it('조합을 돌기에 놓기·시간 ↔ 칸·선반에 올리기도 같음', () => {
    let seed = 7;
    const rand = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
    for (let k = 0; k < 60; k += 1) {
      const main = Array.from({ length: rand(7) }, () => ({ duration: 20 + rand(400), repeat: 1 + rand(3) }));
      const mix = Array.from({ length: rand(4) }, () => ({ duration: 30 + rand(300), repeat: 1 + rand(2), startSeconds: rand(1500) }));
      const mine = app.comboLayout<app.RowItem>(main, mix);
      expect(mine).toEqual(web.comboLayout<app.RowItem>(main, mix));
      const t = rand(3000);
      expect(app.studAt(mine.main, t)).toBeCloseTo(web.studAt(mine.main, t), 9);
      expect(app.timeAtStud(mine.main, app.studAt(mine.main, t))).toBeCloseTo(t, 6);
      const sizes = Array.from({ length: rand(9) }, () => 80 + rand(200));
      expect(app.packShelves(sizes, 346, 20, (w) => w)).toEqual(web.packShelves(sizes, 346, 20, (w) => w));
    }
  });

  it('첫째 줄은 빈틈없이, 둘째 줄은 가장 가까운 돌기에 겹치지 않게', () => {
    const out = app.comboLayout<app.RowItem>([{ duration: 180 }, { duration: 240 }], [{ duration: 120, startSeconds: 100 }, { duration: 60, startSeconds: 130 }]);
    expect(out.main.map((b) => [b.x, b.n])).toEqual([[0, 3], [3, 4]]);
    expect(out.mix.map((b) => [b.x, b.n])).toEqual([[2, 2], [4, 1]]);
    expect(out.studs).toBe(7);
  });
});
