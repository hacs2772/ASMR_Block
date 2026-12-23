import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** 휴대폰 설정의 "동작 줄이기"를 켠 사람인지 (켰으면 움직임을 멈춘 모습으로) */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduce(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => { alive = false; sub?.remove(); };
  }, []);
  return reduce;
}
