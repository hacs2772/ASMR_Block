import { GIVE_UP_MS, retryDelay, shouldGiveUp } from './reconnect';

it('점점 천천히 다시 해 보고 길어도 30초마다', () => {
  expect([0, 1, 2, 3, 4, 50].map(retryDelay)).toEqual([2000, 4000, 8000, 16000, 30000, 30000]);
});

it('15분 넘게 안 이어지면 그만둠 (한밤중에 갑자기 소리가 나지 않게)', () => {
  expect(shouldGiveUp(1000, 1000 + GIVE_UP_MS - 1)).toBe(false);
  expect(shouldGiveUp(1000, 1000 + GIVE_UP_MS)).toBe(true);
});
