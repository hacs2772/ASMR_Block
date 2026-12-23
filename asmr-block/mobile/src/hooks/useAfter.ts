import { useEffect, useState } from 'react';

/**
 * 이만큼 지났는지. 늦게 온 칸이 끼어들어 보던 화면이 밀리지 않게 여러 목록을 같이 기다리되,
 * 하나가 느리다고 화면이 안 뜨지는 않게 언제까지 기다릴지 정할 때 씀
 */
export function useAfter(ms: number) {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setPassed(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return passed;
}
