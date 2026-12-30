import { retryDelay, shouldGiveUp, STALLED_MS } from '@/lib/reconnect';

/** 한 번 받은 소리를 휴대폰에 담아 두기 시작하는 때: 잠깐 틀어 본 것까지 받지 않게 이만큼 들은 뒤 */
export const KEEP_AFTER_MS = 20 * 1000;

type Player = {
  play: () => void;
  pause: () => void;
  replace: (uri: string) => void;
  seekTo: (seconds: number) => Promise<void>;
  readonly currentTime: number;
  readonly isLoaded: boolean;
};
type Status = { playing: boolean; isLoaded: boolean; isBuffering: boolean; currentTime: number; duration: number; error?: string | null };
type Track = { playlistId: number; uri: string; repeat: boolean };
type Deps = {
  player: Player;
  /** 지금 틀 수 있는 소리 주소. 이제 못 듣는 조합이면 null, 서버에 못 닿으면 오류 */
  freshUrl: (playlistId: number) => Promise<string | null>;
  /** 소리 파일을 휴대폰에 받아 두고 그 주소를 (못 받으면 null) */
  keep: (uri: string) => Promise<string | null>;
  /** 끊겨서 다시 잇는 중이면 듣던 자리(초), 아니면 null */
  onLost: (at: number | null) => void;
};

/**
 * 밤새 소리가 끊기지 않게 지키는 일 (PlayerProvider가 하나만 씀).
 * - 끊김: 오류가 나거나 20초 동안 소리가 안 나아가면 조금씩 기다렸다가 듣던 자리부터 다시. 15분 넘게 안 되면 멈춰 둠
 * - 반복하는 조합: 트는 동안 파일을 휴대폰에 받아 두고, 한 바퀴를 돌아 처음으로 갈 때 그 파일로 바꿈
 *   (안드로이드는 바퀴마다 인터넷에서 새로 받아서, 밤새 틀면 데이터를 수백 MB 쓰고 끊기기도 쉬움)
 */
export function createKeeper({ player, freshUrl, keep, onLost }: Deps) {
  let track: Track | null = null;
  let kept: string | null = null;     // 휴대폰에 받아 둔 파일
  let usingKept = false;
  let wanted = false;                 // 소리가 나고 있어야 하는지
  let broken = false;                 // 멈춘 사이 끊겨서, 다시 틀 때 새로 받아야 함
  let at = 0;                         // 마지막으로 들은 자리
  let movedAt = 0;
  let lostSince: number | null = null;
  let tries = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let loadTimer: ReturnType<typeof setInterval> | undefined;
  let watchTimer: ReturnType<typeof setInterval> | undefined;
  let keepTimer: ReturnType<typeof setTimeout> | undefined;

  const clearRetry = () => {
    clearTimeout(retryTimer);
    clearInterval(loadTimer);
  };
  const found = () => {
    clearRetry();
    lostSince = null;
    movedAt = Date.now();
    onLost(null);
  };
  const giveUp = () => {
    wanted = false;
    broken = true;
    player.pause();
    found();
  };

  const lose = () => {
    if (lostSince === null) {
      lostSince = Date.now();
      tries = 0;
      onLost(at);
    }
    clearRetry();
    retryTimer = setTimeout(retry, retryDelay(tries));
    tries += 1;
  };

  async function retry() {
    clearRetry();
    if (!track || lostSince === null) return;
    if (shouldGiveUp(lostSince, Date.now())) { giveUp(); return; }
    const mine = track;
    const since = lostSince;
    let uri: string | null;
    try {
      uri = kept ?? await freshUrl(mine.playlistId);
    } catch {
      if (track === mine && lostSince === since) lose();
      return;
    }
    // 묻는 사이에 직접 멈췄거나, 다른 조합을 틀었거나, 저절로 다시 이어졌으면 그만
    if (track !== mine || lostSince !== since) return;
    if (!uri) { giveUp(); return; }
    usingKept = uri === kept;
    player.pause();
    player.replace(uri);
    // 새로 받은 소리가 준비되면 듣던 자리로 옮긴 뒤 틀기 (준비 전에 옮기면 아이폰은 처음부터 나옴)
    loadTimer = setInterval(() => {
      if (!player.isLoaded) return;
      clearInterval(loadTimer);
      player.seekTo(at).catch(() => undefined).finally(() => { if (track === mine && lostSince === since) player.play(); });
    }, 500);
    retryTimer = setTimeout(lose, STALLED_MS); // 이번에도 소리가 안 나오면 다시
  }

  const watch = () => {
    if (!wanted || lostSince !== null) return;
    const now = Date.now();
    // 화면이 꺼져 소식이 밀렸을 수 있으니 플레이어에 직접 물어봄
    if (player.currentTime !== at) {
      at = player.currentTime;
      movedAt = now;
    } else if (now - movedAt >= STALLED_MS) lose();
  };

  const keepLater = () => {
    clearTimeout(keepTimer);
    const mine = track;
    if (!mine?.repeat || kept || !/^https?:/.test(mine.uri)) return;
    keepTimer = setTimeout(() => {
      keep(mine.uri).then((uri) => { if (track === mine) kept = uri; }).catch(() => undefined);
    }, KEEP_AFTER_MS);
  };

  return {
    /** 새 조합을 틀 때 (player.replace와 같이) */
    load(next: Track) {
      clearRetry();
      if (lostSince !== null) onLost(null);
      lostSince = null;
      track = next;
      kept = null;
      usingKept = false;
      broken = false;
      at = 0;
      keepLater();
    },
    /** 틀기 전에. 끊긴 채 멈춰 둔 소리면 여기서 듣던 자리부터 새로 받아 틀고 true */
    resume(): boolean {
      wanted = true;
      movedAt = Date.now();
      watchTimer ??= setInterval(watch, 5000);
      if (!broken) return false;
      broken = false;
      lose();
      void retry();
      return true;
    },
    /** 자리 옮기기 (by면 지금 자리에서 그만큼). 끊겨 있으면 다시 이을 자리만 바꾸고 true */
    move(seconds: number, by = false): boolean {
      if (lostSince === null && !broken) return false;
      at = Math.max(0, by ? at + seconds : seconds);
      if (lostSince !== null) onLost(at);
      return true;
    },
    /** 직접 멈춤 · 타이머가 끝남 */
    pause() {
      if (lostSince !== null) giveUp();
      wanted = false;
      clearInterval(watchTimer);
      watchTimer = undefined;
    },
    /** 플레이어 닫기 */
    unload() {
      this.pause();
      clearTimeout(keepTimer);
      track = null;
      broken = false;
    },
    setRepeat(repeat: boolean) {
      if (!track || track.repeat === repeat) return;
      track = { ...track, repeat };
      keepLater();
    },
    /** 앱으로 돌아왔을 때: 끊겨 있으면 바로 다시 */
    wake() {
      if (lostSince !== null) void retry();
    },
    onStatus(s: Status) {
      if (!track) return;
      if (lostSince !== null) {
        if (s.playing && !s.error && !s.isBuffering && Math.abs(s.currentTime - at) < 30 && s.currentTime !== at) found();
        return;
      }
      if (s.error && !s.isLoaded) {
        if (wanted) lose();
        else broken = true;
        return;
      }
      // 잠금화면에서 멈추거나 틀었을 때도 (소리를 기다리는 중은 멈춘 것이 아님)
      if (s.playing && !wanted) {
        broken = false;
        this.resume();
      }
      else if (!s.playing && s.isLoaded && !s.isBuffering) wanted = false;
      if (!s.isLoaded || s.currentTime === at) return;
      const wrapped = s.playing && s.currentTime < 3 && at > s.duration - 5 && s.duration > 10;
      at = s.currentTime;
      movedAt = Date.now();
      if (wrapped && track.repeat && kept && !usingKept) {
        usingKept = true;
        player.replace(kept);
        player.play();
      }
    },
  };
}
export type Keeper = ReturnType<typeof createKeeper>;
