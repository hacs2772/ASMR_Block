import { create } from 'zustand';
import { playlistApi } from '../api/api';
import { listenLabel } from '../lib/blocks';
import { createListenMeter, isNewPlay } from '../lib/listen';
import { STALLED_MS, retryDelay, shouldGiveUp } from '../lib/reconnect';
import { positionState, sleepStep } from '../lib/sleep';
import { onQuiet, quiet } from '../lib/sound';
import i18n from '../locales';
import useAuthStore from './authStore';

/**
 * 조합 플레이어 (사이트 전체에 하나): 듣기 화면을 나가도 소리·잠들기 타이머가 그대로 이어짐.
 * 다른 화면에서는 아래 띠(components/common/NowBar)로 멈추고, 듣기 화면(pages/ListenPage)이 큰 조절판.
 * combo = 올려 둔 조합, started = 한 번이라도 틀었는지, lost = 인터넷이 끊겨 다시 잇는 중,
 * sleep = 듣는 중에 직접 고른 잠들기 타이머(분, 0 = 끄기). 안 골랐으면 null → 조합에 정해 둔 시간(listenMinutes)대로
 */
const EMPTY = { combo: null, url: null, started: false, playing: false, lost: false, current: 0, duration: 0, sleep: null, endsAt: null, now: 0 };
export const usePlayer = create(() => EMPTY);
const get = usePlayer.getState;
const set = usePlayer.setState;

let audio = null;
let ticker = 0;
let chosenAt = 0;        // 타이머를 직접 고른 시각
let pausedAt = null;     // 마지막으로 멈춘 시각 (아직 안 틀었으면 null)
let meter = createListenMeter();
let lostSince = null;    // 끊긴 시각 (멀쩡하면 null)
let tries = 0;
let retryTimer = 0;
let resumeAt = null;     // 다시 받은 소리를 여기서부터 (길이를 알게 되면 옮김)
let moved = { key: '', at: 0 }; // 마지막으로 소리가 나아가거나 새로 받은 때
let lastPosition = -1;

const signedIn = () => useAuthStore.getState().isAuthenticated;

/** 화면에 붙여 둠: 옮기거나 떼면 소리가 멈춰서, 처음 한 번만 만들고 그대로 씀 */
function element() {
  if (audio) return audio;
  audio = document.createElement('audio');
  audio.preload = 'metadata';
  audio.dataset.testid = 'listen-audio';
  audio.addEventListener('playing', onPlaying);
  audio.addEventListener('play', () => { if (!lostSince) onPlay(); });
  audio.addEventListener('pause', () => { if (!lostSince) onPause(); });
  audio.addEventListener('error', () => { if (get().playing) lose(); });
  audio.addEventListener('loadedmetadata', () => {
    set({ duration: audio.duration });
    if (resumeAt !== null) audio.currentTime = Math.min(resumeAt, audio.duration - 0.2);
    resumeAt = null;
  });
  audio.addEventListener('timeupdate', onTime);
  document.body.appendChild(audio);
  document.addEventListener('visibilitychange', onBack);
  window.addEventListener('pageshow', onBack);
  window.addEventListener('focus', onBack);
  window.addEventListener('online', () => { if (lostSince) retry(); });
  return audio;
}

/** 오래 들음: 10분·30분·1시간…을 넘을 때마다 알림 (관리자 통계 "잠들 때까지 들었는지" · 잠 기록 "얼마나 들었는지") */
function checkListened() {
  const passed = meter.check(Date.now());
  const { combo } = get();
  if (passed && combo && signedIn()) playlistApi.listened(combo.id, passed).catch(() => {});
}

/** 잠들기 타이머: 끝나는 시각과 시계로만 판단 → 화면이 꺼져 타이머가 늦어져도 어디서든 늦지 않게 멈춤 (마지막 20초는 점점 작게) */
function applySleep() {
  const step = sleepStep(get().endsAt, Date.now());
  if (step.left === null) return false;
  if (step.stop) {
    pausePlayer();
    audio.volume = 1;
    set({ endsAt: null, sleep: null }); // 직접 고른 시간은 한 번만, 다음에 틀면 조합에 정해 둔 대로
    return true;
  }
  if (audio.volume !== step.volume) audio.volume = step.volume;
  return false;
}

function tick() {
  if (get().endsAt) set({ now: Date.now() });
  if (applySleep()) return;
  checkListened();
  if (lostSince) return;
  // 소리가 나아가거나 새로 받은 것이 있으면 멀쩡함
  const { buffered } = audio;
  const key = `${audio.currentTime}/${buffered.length ? buffered.end(buffered.length - 1) : 0}`;
  if (key !== moved.key) moved = { key, at: Date.now() };
  else if (Date.now() - moved.at >= STALLED_MS) lose();
}

function onBack() {
  if (document.hidden || !audio) return;
  set({ now: Date.now() });
  applySleep();
  checkListened();
  if (lostSince) retry();
}

function onPlay() {
  set({ playing: true, started: true, now: Date.now() });
  meter.play(Date.now());
  moved = { key: '', at: Date.now() };
  clearInterval(ticker);
  ticker = setInterval(tick, 500);
  lockScreenState('playing');
}

function onPlaying() {
  if (!lostSince) return;
  lostSince = null;
  tries = 0;
  clearTimeout(retryTimer);
  set({ lost: false });
  onPlay();
}

function onPause() {
  clearInterval(ticker);
  set({ playing: false });
  pausedAt = Date.now();
  meter.pause(Date.now());
  checkListened();
  lockScreenState('paused');
}

function onTime() {
  if (lostSince || audio.readyState < 2) return; // 다시 받는 동안 0초로 돌아간 것은 무시
  set({ current: audio.currentTime });
  applySleep();
  const sec = Math.floor(audio.currentTime);
  if (sec !== lastPosition && 'mediaSession' in navigator && navigator.mediaSession.setPositionState) {
    lastPosition = sec;
    const state = positionState(audio.currentTime, audio.duration);
    if (state) { try { navigator.mediaSession.setPositionState(state); } catch { /* 괜찮음 */ } }
  }
}

/** 듣다가 끊김: 듣던 자리를 기억해 두고 조금씩 기다렸다가 다시 이음 */
function lose() {
  if (!lostSince) {
    lostSince = Date.now();
    tries = 0;
    meter.pause(Date.now());
    set({ lost: true });
  }
  clearTimeout(retryTimer);
  retryTimer = setTimeout(retry, retryDelay(tries));
  tries += 1;
}

function giveUp() {
  clearTimeout(retryTimer);
  lostSince = null;
  audio.pause();
  onPause();
  set({ lost: false });
}

/** 소리 파일을 새로 받아 듣던 자리부터 */
function reload() {
  resumeAt = get().current;
  audio.src = get().url;
}

async function retry() {
  clearTimeout(retryTimer);
  const { combo } = get();
  if (!combo || !lostSince || applySleep()) return;
  if (shouldGiveUp(lostSince, Date.now())) { giveUp(); return; }
  let render;
  try {
    render = await playlistApi.render(combo.id);
  } catch (e) {
    const gone = [403, 404].includes(e?.response?.status);
    if (lostSince && get().combo?.id === combo.id) { if (gone) giveUp(); else lose(); }
    return;
  }
  // 묻는 사이에 직접 멈췄거나 다른 조합을 틀었으면 그만
  if (!lostSince || get().combo?.id !== combo.id) return;
  if (render?.status !== 'DONE' || !render.fileUrl) { giveUp(); return; }
  set({ url: render.fileUrl });
  reload();
  audio.play().catch(() => {});
  retryTimer = setTimeout(lose, STALLED_MS); // 이번에도 소리가 안 나오면 다시
}

/** 조합 올려놓기 (틀지는 않음). 같은 조합·같은 소리면 이름만 새로 */
export function loadPlayer(combo, url) {
  const a = element();
  const now = get();
  if (now.combo?.id === combo.id && now.url === url) {
    set({ combo });
    lockScreen(combo);
    return;
  }
  // 직접 고른 타이머가 가는 중이면 다른 조합을 틀어도 그대로 (앱과 같음)
  const keep = now.sleep && now.endsAt > Date.now() ? { sleep: now.sleep, endsAt: now.endsAt, now: Date.now() } : null;
  resetPlayer();
  a.src = url;
  set({ combo, url, ...keep });
  lockScreen(combo);
}

/** 지금 적용되는 시간(분): 직접 고른 것 → 조합에 정해 둔 것. 0 = 타이머 없음 */
export const sleepMinutes = (s) => s.sleep ?? s.combo?.listenMinutes ?? 0;
/** 반복할지: 타이머가 있거나, 반복하던 조합의 타이머만 껐을 때 */
const repeats = () => sleepMinutes(get()) > 0 || get().combo?.listenMinutes > 0;

/** 듣는 중 잠들기 타이머 바꾸기 (0 = 끄기). 조합에 정해 둔 시간은 그대로. 멈춰 있으면 다시 틀 때부터 셈 */
export function setSleepTimer(minutes) {
  if (!audio || !get().combo) return;
  chosenAt = Date.now();
  set({ sleep: minutes, endsAt: minutes > 0 && get().playing ? chosenAt + minutes * 60 * 1000 : null, now: chosenAt });
  audio.loop = repeats();
  audio.volume = 1; // 스르르 작아지는 중이었으면 원래대로
}

export function startPlayer() {
  const { combo } = get();
  if (!combo) return;
  quiet('player');
  const a = element();
  a.volume = 1;
  // 타이머가 없거나, 멈춰 둔 사이 이미 지났으면(어젯밤에 멈추고 오늘 다시 틀 때) 새로 시작
  if (!(get().endsAt > Date.now())) {
    // 어젯밤에 고르고 멈춘 것은 오늘까지 가져오지 않음 (꺼 둔 채면 밤새 안 꺼짐)
    if (pausedAt !== null && chosenAt < pausedAt && isNewPlay(pausedAt, Date.now())) set({ sleep: null });
    const minutes = sleepMinutes(get());
    set({ endsAt: minutes > 0 ? Date.now() + minutes * 60 * 1000 : null });
  }
  a.loop = repeats();
  // 아이폰: 무음 스위치를 켜 둬도 소리가 나도록 "재생" 종류로 (지원하는 브라우저만)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 괜찮음 */ }
  if (a.error) reload(); // 끊긴 채 멈춰 둔 소리는 다시 받아서
  a.play().catch(() => {});
  // 재생 기록: 처음 틀 때 + 30분 넘게 멈췄다 다시 틀 때 (화면을 켜 둔 채 다음 날 밤에 또 들어도 잠 기록에 남게)
  if (signedIn() && isNewPlay(pausedAt, Date.now())) playlistApi.recordPlay(combo.id).catch(() => {});
  pausedAt = Date.now();
}

export function pausePlayer() {
  if (!audio) return;
  if (lostSince) giveUp();
  else audio.pause();
}

export function togglePlayer() {
  if (get().playing) pausePlayer(); else startPlayer();
}

/** 그 시간으로 (play면 멈춰 있을 때 거기서부터 틀기) */
export function seekPlayer(seconds, play = false) {
  if (!audio || !audio.duration) return;
  audio.currentTime = Math.min(seconds, audio.duration - 0.2);
  set({ current: audio.currentTime, duration: audio.duration });
  if (play && audio.paused) startPlayer();
}

function resetPlayer() {
  clearInterval(ticker);
  clearTimeout(retryTimer);
  if (get().playing) { lostSince = null; audio.pause(); onPause(); }
  lostSince = null;
  resumeAt = null;
  pausedAt = null;
  meter = createListenMeter();
  lastPosition = -1;
  set(EMPTY);
}

/** 플레이어 닫기 (띠의 ×, 로그아웃) */
export function closePlayer() {
  if (!audio || !get().combo) return;
  resetPlayer();
  audio.removeAttribute('src');
  audio.load();
  lockScreen(null);
}

/** 지웠거나, 고쳐서 소리가 달라진 조합이면 내림 (옛 소리가 띠에 남지 않게). url = 새 소리 주소 */
export function dropFromPlayer(id, url = null) {
  const now = get();
  if (String(now.combo?.id) === String(id) && (!url || now.url !== url)) closePlayer();
}

onQuiet('player', pausePlayer);
// 로그아웃하면 앞사람의 조합이 남지 않게. (밤에 로그인이 풀린 것만으로는 끄지 않음)
window.addEventListener('asmr:logout', closePlayer);

/** 잠금화면·알림창 재생 조절 (Media Session): 조합 이름·그림 + 재생/멈춤/이동 */
const CONTROLS = {
  play: startPlayer,
  pause: pausePlayer,
  stop: pausePlayer,
  seekto: (d) => { if (Number.isFinite(d.seekTime)) seekPlayer(d.seekTime); },
  seekbackward: (d) => seekPlayer(Math.max(0, audio.currentTime - (d.seekOffset || 10))),
  seekforward: (d) => seekPlayer(audio.currentTime + (d.seekOffset || 10)),
};
function lockScreen(combo) {
  if (!('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;
  Object.entries(CONTROLS).forEach(([k, fn]) => { try { ms.setActionHandler(k, combo ? fn : null); } catch { /* 지원 안 함 */ } });
  try {
    ms.metadata = combo && new window.MediaMetadata({
      title: combo.title,
      artist: `@${combo.owner?.nickname ?? ''} · ASMR Block`,
      album: combo.listenMinutes > 0 ? i18n.t('common.repeat', { time: listenLabel(combo.listenMinutes) }) : i18n.t('listen.myTingle'),
      artwork: [
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      ],
    });
  } catch { /* MediaMetadata가 없는 브라우저 */ }
}
function lockScreenState(state) {
  try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = state; } catch { /* 괜찮음 */ }
}
