/** 완성본 주소 → 파일 이름 (구성 해시.mp3). 서버 주소든 휴대폰에 저장한 파일이든 같은 소리면 이름이 같음 */
export const fileNameOf = (url: string) => url.split('?')[0].split('/').pop() ?? 'render.mp3';

type Loaded = { playlistId: number; uri: string; listenMinutes?: number } | null;

/**
 * 플레이어에 올라가 있는 것이 이 조합의 "지금 모습"인지.
 * 틀어 둔 조합을 고쳐서 저장하면 파일이 새로 생기고(얼마나 들을까요만 바꾸면 시간만 달라짐), 그때는 옛 소리를 이어 틀지 않고 새로 틀어야 함.
 * 아직 모르는 값(만드는 중 · 인터넷 없음)은 null → 같은 것으로 봄
 */
export function isLoadedTrack(loaded: Loaded, playlistId: number, fileUrl: string | null, listenMinutes: number | null): boolean {
  if (!loaded || loaded.playlistId !== playlistId) return false;
  if (fileUrl && fileNameOf(fileUrl) !== fileNameOf(loaded.uri)) return false;
  return listenMinutes === null || (loaded.listenMinutes ?? 0) === listenMinutes;
}
