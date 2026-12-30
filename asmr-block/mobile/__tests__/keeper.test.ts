import { readFileSync } from 'fs';
import { join } from 'path';
import { createKeeper, KEEP_AFTER_MS } from '@/audio/keeper';
import { GIVE_UP_MS, retryDelay, STALLED_MS } from '@/lib/reconnect';

const URL = 'https://asmrblock.com/files/renders/aaa.mp3';

function setup({ freshUrl = jest.fn(async (): Promise<string | null> => URL), keep = jest.fn(async (): Promise<string | null> => 'file:///aaa.mp3') } = {}) {
  const calls: string[] = [];
  const player = {
    currentTime: 0,
    isLoaded: true,
    play: () => { calls.push('play'); },
    pause: () => { calls.push('pause'); },
    replace: (uri: string) => { calls.push(`replace ${uri}`); player.isLoaded = false; },
    seekTo: async (s: number) => { calls.push(`seek ${s}`); player.currentTime = s; },
  };
  const lost: (number | null)[] = [];
  const keeper = createKeeper({ player, freshUrl, keep, onLost: (v) => { lost.push(v); } });
  const send = (s: Partial<Parameters<typeof keeper.onStatus>[0]>) => {
    if (s.currentTime !== undefined) player.currentTime = s.currentTime;
    keeper.onStatus({ playing: true, isLoaded: true, isBuffering: false, currentTime: player.currentTime, duration: 600, error: null, ...s });
  };
  const start = (repeat = true) => {
    keeper.load({ playlistId: 7, uri: URL, repeat });
    keeper.resume();
  };
  return { keeper, player, calls, lost, freshUrl, keep, send, start };
}

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('밤새 소리 지키기', () => {
  it('듣다가 끊기면 2초 뒤에 새로 받아서, 준비된 다음 듣던 자리부터', async () => {
    const k = setup();
    k.start();
    k.send({ currentTime: 100 });
    k.send({ error: 'Source error', isLoaded: false, playing: false });
    expect(k.lost).toEqual([100]);
    await jest.advanceTimersByTimeAsync(retryDelay(0));
    expect(k.calls).toEqual(['pause', `replace ${URL}`]);
    await jest.advanceTimersByTimeAsync(3000);
    expect(k.calls).toHaveLength(2); // 아직 준비 안 됨
    k.player.isLoaded = true;
    await jest.advanceTimersByTimeAsync(500);
    expect(k.calls.slice(2)).toEqual(['seek 100', 'play']);
    k.send({ currentTime: 100.5 });
    expect(k.lost).toEqual([100, null]);
    k.calls.length = 0;
    k.send({ currentTime: 110 });
    await jest.advanceTimersByTimeAsync(STALLED_MS - 5000);
    expect(k.calls).toEqual([]); // 이어진 뒤에는 건드리지 않음
  });

  it('오류 소식 없이 20초 동안 그대로여도 끊긴 것으로 봄. 소식만 밀렸으면 아님', async () => {
    const k = setup();
    k.start();
    k.send({ currentTime: 50 });
    for (let i = 1; i <= 10; i += 1) {
      k.player.currentTime = 50 + i * 5;
      await jest.advanceTimersByTimeAsync(5000);
    }
    expect(k.lost).toEqual([]);
    await jest.advanceTimersByTimeAsync(STALLED_MS + 5000);
    expect(k.lost).toEqual([100]);
  });

  it('서버에 못 닿으면 계속 해 보다가 15분이 넘으면 멈춰 두고, 다시 누르면 새로 받아서', async () => {
    const freshUrl = jest.fn(async (): Promise<string | null> => { throw new Error('no network'); });
    const k = setup({ freshUrl });
    k.start(false);
    k.send({ currentTime: 100 });
    k.send({ error: 'x', isLoaded: false, playing: false });
    await jest.advanceTimersByTimeAsync(GIVE_UP_MS + 40_000);
    expect(k.lost).toEqual([100, null]);
    expect(k.calls).toEqual(['pause']);
    const asked = freshUrl.mock.calls.length;
    await jest.advanceTimersByTimeAsync(GIVE_UP_MS);
    expect(freshUrl.mock.calls.length).toBe(asked);
    freshUrl.mockResolvedValue(URL);
    expect(k.keeper.move(200)).toBe(true); // 끊긴 채 다른 블록을 누르면 거기서부터
    expect(k.keeper.resume()).toBe(true);
    k.player.isLoaded = true;
    await jest.advanceTimersByTimeAsync(0);
    k.player.isLoaded = true;
    await jest.advanceTimersByTimeAsync(500);
    expect(k.calls.slice(-2)).toEqual(['seek 200', 'play']);
  });

  it('직접 멈췄으면 다시 틀지 않음 (잠금화면에서 멈춰도)', async () => {
    const k = setup();
    k.start(false);
    k.send({ currentTime: 100 });
    k.send({ playing: false });
    await jest.advanceTimersByTimeAsync(60_000);
    expect(k.lost).toEqual([]);
    k.send({ currentTime: 101 });
    k.send({ error: 'x', isLoaded: false, playing: false });
    k.keeper.pause();
    k.calls.length = 0;
    await jest.advanceTimersByTimeAsync(60_000);
    expect(k.calls).toEqual([]);
    expect(k.freshUrl).not.toHaveBeenCalled();
  });

  it('이제 못 듣는 조합이면 멈춤', async () => {
    const k = setup({ freshUrl: jest.fn(async () => null) });
    k.start();
    k.send({ currentTime: 5 });
    k.send({ error: 'x', isLoaded: false, playing: false });
    await jest.advanceTimersByTimeAsync(2000);
    expect(k.lost).toEqual([5, null]);
  });

  it('반복하는 조합은 받아 두었다가 한 바퀴를 돌면 그 파일로 (한 번만), 끊겨도 그 파일로', async () => {
    const k = setup();
    k.start();
    k.send({ currentTime: 1 });
    await jest.advanceTimersByTimeAsync(KEEP_AFTER_MS / 2);
    k.send({ currentTime: 10 });
    await jest.advanceTimersByTimeAsync(KEEP_AFTER_MS / 2);
    expect(k.keep).toHaveBeenCalledTimes(1);
    k.send({ currentTime: 300 });
    expect(k.calls).toEqual([]);
    k.send({ currentTime: 599.5 });
    k.send({ currentTime: 0.3 });
    expect(k.calls).toEqual(['replace file:///aaa.mp3', 'play']);
    k.player.isLoaded = true;
    k.send({ currentTime: 599.5 });
    k.send({ currentTime: 0.3 });
    expect(k.calls).toHaveLength(2);
  });

  it('한 번만 듣거나 이미 휴대폰에 있는 소리는 받지 않음', async () => {
    const k = setup();
    k.start(false);
    k.keeper.load({ playlistId: 8, uri: 'file:///b.mp3', repeat: true });
    await jest.advanceTimersByTimeAsync(KEEP_AFTER_MS * 2);
    expect(k.keep).not.toHaveBeenCalled();
  });
});

it('끊겼을 때 규칙은 웹과 같음', () => {
  const web = readFileSync(join(__dirname, '../../frontend/src/lib/reconnect.js'), 'utf8');
  const app = readFileSync(join(__dirname, '../src/lib/reconnect.ts'), 'utf8').replace(/: number(?=[,)])|: (number|boolean)(?= =>)/g, '');
  const code = (s: string) => s.split('\n').filter((l) => l.startsWith('export')).join('\n');
  expect(code(app)).toBe(code(web));
});
