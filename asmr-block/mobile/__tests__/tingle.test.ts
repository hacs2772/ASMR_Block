import type { Block } from '@/api/types';
import { starterSequence } from '@/components/tingle/TriggerPicker';

jest.mock('@/api/endpoints', () => ({ catalogApi: {}, libraryApi: {} }));

const block = (id: number, duration: number): Block => ({
  id, title: `블록 ${id}`, description: null, fileUrl: null, previewUrl: null, price: 0, owned: true, wished: false, duration,
  talkType: 'NONE', recordedPlace: null, design: null, license: 'OWN', attribution: null, status: 'APPROVED', category: null,
  tags: [], uploader: { id: 1, nickname: 'tester' }, playCount: 0, recentPlays: null,
});

describe('첫 팅글 조합', () => {
  it('고른 트리거를 돌아가며 15분 안팎까지 이어 붙임', () => {
    const { seq, total } = starterSequence([block(1, 200), block(2, 180), block(3, 180)]);
    expect(seq.map((b) => b.id)).toEqual([1, 2, 3, 1, 2]);
    expect(total).toBe(940);
  });

  it('최대 8개, 고른 게 없으면 빈 조합', () => {
    expect(starterSequence([block(1, 30)]).seq).toHaveLength(8);
    expect(starterSequence([])).toEqual({ seq: [], total: 0 });
  });
});
