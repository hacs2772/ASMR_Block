import { create } from 'zustand';

/** 탭 화면 위아래에 겹쳐 있는 것들 (비치는 머리글 · 탭 바 + 작은 플레이어) */
export const useBars = create<{
  /** 화면을 내려서 큰 제목이 머리글 뒤로 들어간 탭 (머리글 가운데에 작은 제목이 나옴) */
  under: Record<string, boolean>;
  /** 아래 탭 + 작은 플레이어의 높이: 그만큼 화면 끝을 비워 둠 */
  bottom: number;
}>(() => ({ under: {}, bottom: 0 }));
