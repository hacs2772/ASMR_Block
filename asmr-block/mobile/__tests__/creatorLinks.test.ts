import { readFileSync } from 'fs';
import { join } from 'path';
import { linkInfo, linkSlots, typedLinkKind } from '@/lib/creatorLinks';

describe('크리에이터 링크', () => {
  it('종류와 이름 (웹 lib/creatorLinks.test.js와 같은 답)', () => {
    expect(linkInfo('https://www.youtube.com/@rainy')).toEqual({ kind: 'youtube', label: 'YouTube' });
    expect(linkInfo('https://youtu.be/abc')).toEqual({ kind: 'youtube', label: 'YouTube' });
    expect(linkInfo('https://instagram.com/rainy')).toEqual({ kind: 'instagram', label: 'Instagram' });
    expect(linkInfo('https://m.tiktok.com/@rainy')).toEqual({ kind: 'tiktok', label: 'TikTok' });
    expect(linkInfo('https://twitter.com/rainy')).toEqual({ kind: 'x', label: 'X' });
    expect(linkInfo('https://blog.naver.com/rainy')).toEqual({ kind: 'link', label: 'blog.naver.com' });
    expect(linkInfo('not a url')).toBeNull();
  });
  it('입력 칸에 https 없이 적어도 종류를 앎', () => {
    expect(typedLinkKind('youtube.com/@me')).toBe('youtube');
    expect(typedLinkKind('')).toBe('link');
    expect(typedLinkKind('my.blog')).toBe('link');
  });
  it('입력 칸은 늘 3개', () => {
    expect(linkSlots(['a'])).toEqual(['a', '', '']);
    expect(linkSlots(null)).toEqual(['', '', '']);
    expect(linkSlots(['a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c']);
  });
  it('웹과 같은 사이트 목록', () => {
    const web = readFileSync(join(__dirname, '../../frontend/src/lib/creatorLinks.js'), 'utf8');
    const app = readFileSync(join(__dirname, '../src/lib/creatorLinks.ts'), 'utf8');
    const kinds = (code: string) => [...code.matchAll(/\['(\w+)', (\/.+\/), '([^']+)'\]/g)].map((m) => m.slice(1).join(' '));
    expect(kinds(app)).toEqual(kinds(web));
    expect(kinds(app)).toHaveLength(5);
  });
});
