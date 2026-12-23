/** @type {import('tailwindcss').Config} */
// 색은 앱(mobile/src/theme.ts)과 같은 값. 화면에서 색 숫자를 직접 쓰지 않고 이 이름으로 씀
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
  theme: {
    extend: {
      colors: {
        // "불은 끄고, 소리를 켜요": 밤의 방 하나. 빛(lamp) = 켜진 것·고른 것·주요 버튼에만
        night: '#0f0c0a',        // 바탕 (불 끈 방)
        card: '#171310',         // 한 겹 밝은 바탕 (창·목록)
        'card-active': '#221c17',
        line: '#2b2520',         // 얇은 선
        'line-strong': '#51483f',
        plate: '#0a0807',        // 한 단계 깊은 바탕 (사진 자리·입력 칸)
        paper: '#f5f0e7',
        lamp: { DEFAULT: '#ffe3b3', soft: 'rgba(255,226,178,0.1)', text: '#ffe9c9' },
        ink: '#f5f0e7',
        muted: '#aea89f',
        faint: '#928b81',        // 작은 글씨도 바탕·카드에서 대비 4.5:1 넘게 (접근성)
        danger: '#ff8f7a',
        success: '#9bdcae',
        warn: '#ffce85',
      },
      fontFamily: {
        sans: ['Pretendard Variable', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'Apple SD Gothic Neo', 'Noto Sans KR', 'sans-serif'],
        // 제목 (고운돋움, 굵기는 하나뿐이라 가짜 굵게를 막음, global.css)
        display: ['"Gowun Dodum"', 'Pretendard Variable', 'Pretendard', 'Apple SD Gothic Neo', 'sans-serif'],
      },
      maxWidth: { page: '1240px' },
    },
  },
  plugins: [],
};
