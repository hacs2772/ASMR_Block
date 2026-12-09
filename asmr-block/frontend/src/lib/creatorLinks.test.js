import { linkInfo, linkSlots } from './creatorLinks';

describe('크리에이터 링크', () => {
  it('종류와 이름', () => {
    expect(linkInfo('https://www.youtube.com/@rainy')).toEqual({ kind: 'youtube', label: 'YouTube' });
    expect(linkInfo('https://youtu.be/abc')).toEqual({ kind: 'youtube', label: 'YouTube' });
    expect(linkInfo('https://instagram.com/rainy')).toEqual({ kind: 'instagram', label: 'Instagram' });
    expect(linkInfo('https://m.tiktok.com/@rainy')).toEqual({ kind: 'tiktok', label: 'TikTok' });
    expect(linkInfo('https://twitter.com/rainy')).toEqual({ kind: 'x', label: 'X' });
    expect(linkInfo('https://blog.naver.com/rainy')).toEqual({ kind: 'link', label: 'blog.naver.com' });
    expect(linkInfo('not a url')).toBeNull();
  });
  it('입력 칸은 늘 3개', () => {
    expect(linkSlots(['a'])).toEqual(['a', '', '']);
    expect(linkSlots(null)).toEqual(['', '', '']);
    expect(linkSlots(['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c']);
  });
});
