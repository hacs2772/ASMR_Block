import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform } from 'react-native';
import { useReduceMotion } from '@/hooks/useReduceMotion';

/** 웹 미리보기는 네이티브 애니메이션이 없어서 JS로 */
export const NATIVE = Platform.OS !== 'web';

/** 켜진 정도 0~1: 숫자이거나, 밖에서 움직이는 값 */
export type Light = number | Animated.Value | Animated.AnimatedInterpolation<number>;

/** 숫자가 바뀌면 불이 스르르 켜지고 꺼지게 (움직이는 값을 주면 그대로 따라감) */
export function useLight(on: Light) {
  const [value] = useState(() => new Animated.Value(typeof on === 'number' ? on : 0));
  const shown = useRef(on);
  useEffect(() => {
    if (typeof on !== 'number') {
      // 일렁이던 블록이 꺼질 때는 밝은 데서부터 스르르 어두워지게 (지금은 value가 화면에 안 쓰임)
      shown.current = 0.85;
      value.setValue(0.85);
      return;
    }
    if (shown.current === on) return;
    shown.current = on;
    Animated.timing(value, { toValue: on, duration: 350, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }).start();
  }, [on, value]);
  return typeof on === 'number' ? value : on as Animated.Value;
}

/** 화면에 떠 있는 동안만 (밤새 화면을 끄고 듣는 동안은 불빛을 움직이지 않음) */
export function useAwake() {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setAwake(state === 'active'));
    return () => sub.remove();
  }, []);
  return awake;
}

/**
 * 들리는 동안 촛불처럼 은은하게 일렁이는 불빛 (멈추면 rest 밝기로).
 * 소리 크기를 직접 재려면 안드로이드에서 마이크 권한이 필요해서 앱은 이렇게 함 (웹은 진짜 소리 크기)
 */
export function useFlicker(playing: boolean, rest = 0.36) {
  const [value] = useState(() => new Animated.Value(rest));
  const calm = useReduceMotion();
  const awake = useAwake();
  useEffect(() => {
    let alive = true;
    const to = (toValue: number, duration: number, then?: () => void) => {
      Animated.timing(value, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE })
        .start(({ finished }) => { if (finished && alive) then?.(); });
    };
    if (!playing) to(rest, 350);
    else if (calm || !awake) to(1, 350);
    else {
      const step = () => to(0.64 + Math.random() * 0.36, 260 + Math.random() * 620, step);
      to(1, 260, step);
    }
    return () => { alive = false; };
  }, [playing, rest, calm, awake, value]);
  return value;
}
