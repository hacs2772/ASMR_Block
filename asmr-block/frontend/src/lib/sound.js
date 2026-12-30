/**
 * 사이트에서 소리를 내는 곳은 한 번에 하나만 (미리듣기 · 조합 플레이어 · 편집기 전체 듣기 · 구간 고르기 · 팅글 찾기).
 * 멈추는 법을 맡겨 두고(onQuiet), 소리를 내기 전에 quiet('내 이름')으로 나머지를 멈춤
 */
const stops = new Map();
export const onQuiet = (name, stop) => { stops.set(name, stop); };
export const quiet = (except) => stops.forEach((stop, name) => { if (name !== except) stop(); });
