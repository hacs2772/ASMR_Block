import { FADE_MS, formatRemaining, isAtEnd, sleepTimerVolume, timerState } from '@/audio/sleepTimer';

describe('수면 타이머', () => {
  it('끝나기 30초 전까지는 원래 볼륨, 그 뒤로 서서히 줄어 0', () => {
    expect(sleepTimerVolume(10 * 60_000)).toBe(1);
    expect(sleepTimerVolume(FADE_MS)).toBe(1);
    expect(sleepTimerVolume(FADE_MS / 2)).toBe(0.5);
    expect(sleepTimerVolume(0)).toBe(0);
    expect(sleepTimerVolume(-500)).toBe(0);
    expect(sleepTimerVolume(FADE_MS / 4, 0.8)).toBe(0.2);
  });

  it('시각이 지났을 때: 그 전부터 틀고 있었으면 멈추고, 지난 뒤에 새로 튼 것이면(어젯밤 타이머) 멈추지 않고 새로 시작', () => {
    expect(timerState(1000, 999, 0)).toBe('run');
    expect(timerState(1000, 1000, 0)).toBe('stop');
    expect(timerState(1000, 5000, 0)).toBe('stop'); // 화면이 꺼져 늦게 확인
    expect(timerState(1000, 5000, null)).toBe('stop'); // 멈춰 있는 사이 지남
    expect(timerState(1000, 5000, 4900)).toBe('stale');
  });

  it('끝까지 들었는지 (아직 안 불러온 소리는 아님)', () => {
    expect(isAtEnd(60, 60)).toBe(true);
    expect(isAtEnd(59.7, 60)).toBe(true);
    expect(isAtEnd(50, 60)).toBe(false);
    expect(isAtEnd(0, 0)).toBe(false);
    expect(isAtEnd(0, Number.NaN)).toBe(false);
  });

  it('남은 시간 표시', () => {
    expect(formatRemaining(15 * 60_000)).toBe('15:00');
    expect(formatRemaining(61_500)).toBe('1:02');
    expect(formatRemaining(-1)).toBe('0:00');
  });
});
