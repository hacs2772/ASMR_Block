import { errorBody, shouldReport } from '@/lib/errorReport';

describe('오류 기록 (V27)', () => {
  it('서버 응답 오류·취소·빈 오류는 안 보냄', () => {
    const api = Object.assign(new Error('없어요'), { name: 'ApiError' });
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    expect(shouldReport(api)).toBe(false);
    expect(shouldReport(abort)).toBe(false);
    expect(shouldReport(null)).toBe(false);
    expect(shouldReport(new Error('  '))).toBe(false);
    expect(shouldReport(new TypeError('x is undefined'))).toBe(true);
    expect(shouldReport('그냥 글')).toBe(true);
  });

  it('보낼 내용: 앱·종류·문장·화면 경로, 길면 자름', () => {
    const error = new TypeError('x is undefined');
    const body = errorBody('render', error, '/player/3', 'in Player');
    expect(body.client).toBe('app');
    expect(body.kind).toBe('render');
    expect(body.message).toBe('x is undefined');
    expect(body.page).toBe('/player/3');
    expect(body.stack).toContain('in Player');
    expect(errorBody('error', new Error('a'.repeat(3000))).message).toHaveLength(1000);
  });
});
