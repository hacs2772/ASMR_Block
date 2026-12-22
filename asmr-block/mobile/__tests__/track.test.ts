import { fileNameOf, isLoadedTrack } from '@/audio/track';

describe('플레이어에 올라간 조합이 지금 모습인지', () => {
  const loaded = { playlistId: 7, uri: 'https://asmrblock.com/files/renders/aaa.mp3', listenMinutes: 60 };

  it('같은 조합·같은 소리·같은 시간이면 그대로 이어서', () => {
    expect(isLoadedTrack(loaded, 7, 'https://asmrblock.com/files/renders/aaa.mp3', 60)).toBe(true);
    // 휴대폰에 저장한 파일로 틀고 있어도 같은 소리
    expect(isLoadedTrack({ ...loaded, uri: 'file:///data/renders/aaa.mp3' }, 7, 'https://asmrblock.com/files/renders/aaa.mp3', 60)).toBe(true);
    // 아직 모르면(만드는 중 · 인터넷 없음) 같은 것으로
    expect(isLoadedTrack(loaded, 7, null, null)).toBe(true);
  });

  it('고쳐서 저장했으면(소리가 바뀌었거나 들을 시간이 바뀜) 새로 틀어야 함', () => {
    expect(isLoadedTrack(loaded, 7, 'https://asmrblock.com/files/renders/bbb.mp3', 60)).toBe(false);
    expect(isLoadedTrack(loaded, 7, 'https://asmrblock.com/files/renders/aaa.mp3', 0)).toBe(false);
    expect(isLoadedTrack({ ...loaded, listenMinutes: undefined }, 7, null, 0)).toBe(true);
  });

  it('다른 조합이거나 아무것도 없으면 아님', () => {
    expect(isLoadedTrack(loaded, 8, null, null)).toBe(false);
    expect(isLoadedTrack(null, 7, null, null)).toBe(false);
  });

  it('파일 이름', () => {
    expect(fileNameOf('https://a.b/files/renders/abc.mp3?v=1')).toBe('abc.mp3');
  });
});
