import { closePlayer, dropFromPlayer, loadPlayer, pausePlayer, setSleepTimer, sleepMinutes, startPlayer, usePlayer } from './playerStore';

jest.mock('../api/api', () => ({ playlistApi: { recordPlay: () => Promise.resolve(), listened: () => Promise.resolve() } }));
jest.mock('./authStore', () => ({ __esModule: true, default: { getState: () => ({ isAuthenticated: false }) } }));

const MIN = 60 * 1000;
let now = 0;
const sound = () => document.querySelector('[data-testid="listen-audio"]');
const get = usePlayer.getState;
const left = () => (get().endsAt === null ? null : Math.round((get().endsAt - now) / MIN));
/** ms가 지난 뒤 화면으로 돌아옴 (밀렸던 타이머를 확인) */
const pass = (ms) => { now += ms; window.dispatchEvent(new Event('focus')); };

beforeAll(() => {
  const proto = window.HTMLMediaElement.prototype;
  proto.load = () => {};
  proto.play = function play() { this.dispatchEvent(new Event('play')); return Promise.resolve(); };
  proto.pause = function pause() { this.dispatchEvent(new Event('pause')); };
});
beforeEach(() => {
  now += 100 * 60 * MIN;
  jest.spyOn(Date, 'now').mockImplementation(() => now); // 설정이 검사마다 흉내를 지워서 매번
});
afterEach(closePlayer);

const once = { id: 1, title: '한 바퀴', listenMinutes: 0 };
const night = { id: 2, title: '밤새', listenMinutes: 60 };

it('한 바퀴만 듣는 조합도 고른 시간 동안 반복하고 꺼지고, 다음에 틀면 원래대로', () => {
  loadPlayer(once, '/a.mp3');
  startPlayer();
  expect([left(), sound().loop]).toEqual([null, false]);
  setSleepTimer(30);
  expect([left(), sound().loop, sleepMinutes(get())]).toEqual([30, true, 30]);
  pass(30 * MIN);
  expect([get().playing, left()]).toEqual([false, null]);
  startPlayer();
  expect([left(), sound().loop]).toEqual([null, false]);
});

it('멈춰 둔 채 고르면 다시 틀 때부터 세고, 끄면 계속 들림', () => {
  loadPlayer(night, '/b.mp3');
  setSleepTimer(15);
  expect(left()).toBe(null);
  pass(5 * MIN);
  startPlayer();
  expect(left()).toBe(15);
  setSleepTimer(0);
  expect([left(), sound().loop]).toEqual([null, true]);
  pass(300 * MIN);
  expect(get().playing).toBe(true);
});

it('어젯밤에 고른 것은 오늘 밤에 남지 않음 (잠깐 멈춘 것은 그대로)', () => {
  loadPlayer(night, '/b.mp3');
  startPlayer();
  now += MIN;
  setSleepTimer(0);
  now += MIN;
  pausePlayer();
  pass(5 * MIN);
  startPlayer();
  expect(left()).toBe(null);
  now += MIN;
  pausePlayer();
  pass(20 * 60 * MIN);
  startPlayer();
  expect([left(), sleepMinutes(get())]).toEqual([60, 60]);
});

it('고른 타이머는 다른 조합을 틀어도 이어지고, 안 골랐으면 그 조합의 시간대로', () => {
  loadPlayer(night, '/b.mp3');
  startPlayer();
  setSleepTimer(120);
  now += 10 * MIN;
  loadPlayer(once, '/a.mp3');
  startPlayer();
  expect([left(), sound().loop]).toEqual([110, true]);
  closePlayer();
  loadPlayer(night, '/b.mp3');
  startPlayer();
  expect(left()).toBe(60);
});

it('지운 조합·고쳐서 소리가 달라진 조합만 내림', () => {
  loadPlayer(night, '/b.mp3');
  startPlayer();
  dropFromPlayer(1);
  dropFromPlayer('2', '/b.mp3'); // 이름만 고침 → 소리는 그대로
  expect(get().playing).toBe(true);
  dropFromPlayer(2, '/new.mp3');
  expect([get().combo, get().playing]).toEqual([null, false]);
});
