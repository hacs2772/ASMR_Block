import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type { BenchArt } from '@/components/brand/Bench';
import { fileNameOf } from './track';

/**
 * 완성본 오프라인 저장 (비행기 모드/와이파이 없이 자면서 듣기).
 * 파일: <앱 문서 폴더>/renders/<해시>.mp3, 목록: renders/index.json
 * 웹 미리보기에서는 지원하지 않음.
 */
export const canDownload = Platform.OS !== 'web';

export type SavedTrack = {
  playlistId: number;
  title: string;
  subtitle: string;
  colors: string[];
  /** 나무판 그림 (예전에 저장한 것에는 없음 → colors로) */
  art?: BenchArt;
  duration: number;
  /** 얼마나 들을까요? (분) — 인터넷 없이 틀어도 밤새 반복되게. 예전에 저장한 것에는 없음 */
  listenMinutes?: number;
  /** 저장한 사람 (예전에 저장한 것에는 없음 → 누구에게나 보임) */
  userId?: number;
  fileName: string;
  savedAt: string;
};

const dir = () => new Directory(Paths.document, 'renders');
const indexFile = () => new File(Paths.document, 'renders', 'index.json');
const fileOf = (fileName: string) => new File(Paths.document, 'renders', fileName);

export async function listSaved(): Promise<SavedTrack[]> {
  if (!canDownload) return [];
  const index = indexFile();
  if (!index.exists) return [];
  try {
    const tracks = JSON.parse(await index.text()) as SavedTrack[];
    return tracks.filter((t) => fileOf(t.fileName).exists);
  } catch {
    return [];
  }
}

async function writeIndex(tracks: SavedTrack[]) {
  const index = indexFile();
  if (!index.exists) index.create();
  await index.write(JSON.stringify(tracks));
}

/** 다 받은 파일만 제 이름으로 (안드로이드는 받다가 끊기면 반쪽 파일이 남아서, 저장된 줄 알고 중간에 끝나는 소리를 틀게 됨) */
async function fetchTo(remoteUrl: string, folder: Directory, fileName: string): Promise<File> {
  const file = new File(folder, fileName);
  if (file.exists) return file;
  if (!folder.exists) folder.create({ intermediates: true });
  const part = new File(folder, `${fileName}.part`);
  if (part.exists) part.delete();
  await File.downloadFileAsync(remoteUrl, part);
  part.rename(fileName);
  return new File(folder, fileName);
}

/** 저장되어 있으면 로컬 파일 주소 */
export function localUriOf(remoteUrl: string): string | null {
  if (!canDownload) return null;
  const file = fileOf(fileNameOf(remoteUrl));
  return file.exists ? file.uri : null;
}

export function localUriOfSaved(track: SavedTrack): string {
  return fileOf(track.fileName).uri;
}

export async function saveTrack(remoteUrl: string, info: Omit<SavedTrack, 'fileName' | 'savedAt'>): Promise<string> {
  const fileName = fileNameOf(remoteUrl);
  const file = await fetchTo(remoteUrl, dir(), fileName);

  const others = (await listSaved()).filter((t) => t.playlistId !== info.playlistId);
  await writeIndex([{ ...info, fileName, savedAt: new Date().toISOString() }, ...others]);
  return file.uri;
}

export async function removeTrack(playlistId: number): Promise<void> {
  const tracks = await listSaved();
  const target = tracks.find((t) => t.playlistId === playlistId);
  const rest = tracks.filter((t) => t.playlistId !== playlistId);
  // 다른 플레이리스트가 같은 파일(같은 구성)을 쓰고 있으면 파일은 남김
  if (target && !rest.some((t) => t.fileName === target.fileName)) {
    const file = fileOf(target.fileName);
    if (file.exists) file.delete();
  }
  await writeIndex(rest);
}

/** 밤새 반복하는 소리를 잠깐 받아 두는 곳 (휴대폰이 필요하면 비우는 캐시 폴더, 최근 것 몇 개만) */
const KEEP_FILES = 3;
const nightDir = () => new Directory(Paths.cache, 'night');

/** 받아 둔 것이 있으면 그 주소 */
export function keptUriOf(remoteUrl: string): string | null {
  if (!canDownload) return null;
  try {
    const file = new File(nightDir(), fileNameOf(remoteUrl));
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/** 받아 두고 그 주소. 웹 미리보기는 브라우저가 알아서 담아 두니 하지 않음 */
export async function keepForNight(remoteUrl: string): Promise<string | null> {
  if (!canDownload) return null;
  const saved = localUriOf(remoteUrl);
  if (saved) return saved;
  const folder = nightDir();
  const file = await fetchTo(remoteUrl, folder, fileNameOf(remoteUrl));
  const others = folder.list().filter((f): f is File => f instanceof File && f.name !== file.name)
    .sort((a, b) => (b.modificationTime ?? 0) - (a.modificationTime ?? 0));
  others.slice(KEEP_FILES - 1).forEach((f) => { try { f.delete(); } catch { /* 다음에 지움 */ } });
  return file.uri;
}
