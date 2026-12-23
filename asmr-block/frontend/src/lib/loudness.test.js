import { breath, envelopeOf, levelAt, lightAt } from './loudness';

test('소리 크기 목록: 가장 큰 곳이 1, 조용한 곳은 작게', () => {
  const rate = 1000;
  const s = new Float32Array(2000).map((_, i) => (i < 1000 ? 0.05 : 0.5) * Math.sin(i));
  const e = envelopeOf(s, rate, 10);
  expect(e).toHaveLength(20);
  expect(Math.max(...e)).toBeCloseTo(1, 5);
  expect(e[2]).toBeLessThan(0.15);
  expect(e[15]).toBeGreaterThan(0.9);
});

test('소리가 없으면 0으로 나누지 않음', () => {
  expect([...envelopeOf(new Float32Array(100), 100, 10)]).toEqual(Array(10).fill(0));
});

test('재 둔 길이를 넘으면 되풀이하고, 못 쟀으면 숨 쉬듯', () => {
  const e = Float32Array.from([0.1, 0.9]);
  expect(levelAt(e, 0, 1)).toBeCloseTo(0.1, 5);
  expect(levelAt(e, 3, 1)).toBeCloseTo(0.9, 5);
  for (let t = 0; t < 40; t += 0.3) {
    expect(levelAt(null, t)).toBe(breath(t));
    expect(breath(t)).toBeGreaterThan(0);
    expect(breath(t)).toBeLessThan(1);
  }
});

test('켜진 블록은 늘 충분히 밝고 1을 넘지 않음', () => {
  expect(lightAt(0)).toBeGreaterThan(0.7);
  expect(lightAt(1)).toBe(1);
});
