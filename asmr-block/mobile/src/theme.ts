/**
 * 앱 전체 색·글씨·간격. 화면에서는 숫자 대신 이 값들을 씁니다 (웹 tailwind.config.js·global.css와 같은 값).
 * "불은 끄고, 소리를 켜요": 화면 전체가 불 끈 밤의 방 하나이고, 빛 = 상태.
 * 꺼진 것은 어두운 유리, 재생 중·고른 것·주요 버튼에만 불이 들어옴. 상자 대신 얇은 선과 여백으로 나눔
 */
export const colors = {
  bg: '#0F0C0A',
  /** 창·펼친 목록처럼 바탕과 나눠야 할 때만 쓰는 판 */
  card: '#171310',
  cardActive: '#221C17',
  /** 얇은 선 */
  border: '#2B2520',
  borderStrong: '#51483F',
  /** 바탕이 사진일 때도 쓰는 비치는 선 */
  hair: 'rgba(245, 240, 231, 0.12)',
  hairStrong: 'rgba(245, 240, 231, 0.3)',
  /** 바탕보다 한 단계 깊은 곳 */
  plate: '#0A0807',
  paper: '#F5F0E7',
  /** 불빛 (고른 것 아래 작은 점, 지나온 재생 줄) */
  primary: '#FFE9C4',
  primarySoft: 'rgba(255, 226, 178, 0.1)',
  /** 누를 수 있는 글자 (글자 버튼·링크): 밑줄 대신 불빛 색으로 알아보게 */
  primaryText: '#FFCF8A',
  text: '#F5F0E7',
  muted: '#AEA89F',
  faint: '#928B81', // 작은 글씨도 바탕에서 대비 4.5:1 넘게 (접근성, 웹과 같음)
  danger: '#FF8F7A',
  success: '#9BDCAE',
  warn: '#FFCE85',
  white: '#FFFFFF',
  /** 주요 버튼 = 우윳빛 전등갓 (위 → 아래) + 그 위 글씨 */
  opalTop: '#FFFAF0',
  opalBottom: '#EADFCC',
  opalInk: '#1D1611',
  /** 유리창 안쪽 어둠 · 꺼진 사진을 덮는 어둠 */
  glassInside: '#0C0A09',
  glassDim: '#0D0A08',
  /** 아주 옅은 바탕 (얇은 선 버튼 · 쓰는 칸 · 파일 고르는 칸) */
  wash: 'rgba(245, 240, 231, 0.035)',
  /** 눌러 쓰는 자리의 바탕 (쓰는 칸 · 칩 · 고르기 칸의 홈), 누르는 동안의 목록 줄 */
  fill: 'rgba(245, 240, 231, 0.075)',
  press: 'rgba(245, 240, 231, 0.06)',
  /** 둘·셋 중 고르기에서 고른 칸 */
  segment: '#453C33',
  /** 뒤가 비치는 바탕 위에 덮는 어둠 (안드로이드는 거의 안 비치게) */
  frost: 'rgba(15, 12, 10, 0.62)',
  frostSolid: 'rgba(17, 14, 12, 0.97)',
  /** 지나가지 않은 진행 줄 */
  track: 'rgba(245, 240, 231, 0.16)',
  /** 불 켜진 선: 고른 칩 · 쓰는 중인 칸 */
  litLine: 'rgba(255, 233, 196, 0.42)',
  litLineStrong: 'rgba(255, 233, 196, 0.75)',
  /** 잠 기록 창문에 켜진 불 (위 → 아래) */
  windowTop: '#FFE7BD',
  windowBottom: '#D59A4C',
  /** 영상 뒤 */
  black: '#000000',
  /** 켜고 끄기: 꺼짐 → 켜짐 (바탕 · 손잡이) */
  switchOff: '#3A332C',
  switchOn: '#C68A3E',
  knobOff: '#D9D2C7',
  knobOn: '#FFFAF0',
  /** 재생 위치 불빛 줄 */
  head: '#FFF1D6',
  /** 끌어 온 블록이 놓일 자리 (선 · 바탕) */
  slotLine: 'rgba(255, 240, 214, 0.5)',
  slotFill: 'rgba(255, 240, 214, 0.1)',
  /** 내 블록함으로 끌어오면 덮는 어둠 ("여기 놓으면 빼기" 뒤) */
  veil: 'rgba(15, 12, 10, 0.92)',
  /** 사진 위 글씨 뒤 어둠 */
  shade: 'rgba(12, 9, 7, 0.72)',
  /** 창 뒤 어둠 */
  backdrop: 'rgba(0, 0, 0, 0.7)',
} as const;

/** 번지는 빛 (boxShadow) */
export const glow = {
  dot: '0 0 10px 2px rgba(255, 214, 150, 0.8)',
  button: '0 0 34px rgba(255, 226, 178, 0.18)',
  play: '0 0 44px rgba(255, 226, 178, 0.28)',
  line: '0 0 14px 1px rgba(255, 222, 166, 0.6)',
  head: '0 0 14px 1px rgba(255, 222, 166, 0.8)',
  knob: '0 2px 6px rgba(0, 0, 0, 0.35)',
  grip: '0 0 20px rgba(255, 226, 178, 0.4)',
  window: '0 0 26px rgba(255, 214, 150, 0.26)',
  /** 떠 있는 것 아래 그림자 */
  shadow: '0 14px 40px rgba(0, 0, 0, 0.6)',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, page: 22 } as const;
export const radius = { sm: 6, md: 12, lg: 14, pill: 999 } as const;

/** 제목 글씨 (고운돋움, 굵기 하나뿐이라 fontWeight는 쓰지 않음). _layout에서 시작할 때 불러옴. 본문은 휴대폰 기본 글씨 */
export const fonts = { display: 'GowunDodum_400Regular' } as const;

/** 제목 글씨 한 벌: styles에 ...display(26)처럼 펼쳐 씀 */
export const display = (size: number, line = 1.32) => ({
  color: colors.text, fontFamily: fonts.display, fontSize: size, lineHeight: Math.round(size * line), letterSpacing: -size * 0.03,
}) as const;

/** 내용 한 묶음: 상자 대신 위쪽 얇은 선 (좌우 여백은 화면이 정함) */
export const section = { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 24, paddingBottom: 28 } as const;

export const categoryFallbackColor = '#9AA0AE';

/** 트리거 묶음 색 (서버 분류 색과 같은 값). 유리 색은 lib/glass.ts */
export const triggerColor = {
  tap: '#FF8A3D', scratch: '#F2B93B', crinkle: '#8CCB4E', whisper: '#FF6FA3', slime: '#B98CF5',
  cut: '#F2706B', rain: '#58A6F2', nature: '#40BF85', place: '#25BDB0', noise: '#9AA0AE',
} as const;
