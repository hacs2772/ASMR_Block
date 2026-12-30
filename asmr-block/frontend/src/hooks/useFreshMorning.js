import { useEffect } from 'react';
import { usePlayer } from '../store/playerStore';
import { usePreviewStore } from './usePreview';

/** 이만큼 화면을 떠났다 돌아오면 새로 받음 (3시간) */
export const AWAY = 3 * 60 * 60 * 1000;
/** 새로 받아도 잃을 것이 없는 화면만 (듣기·조합 만들기·판매는 그대로) */
const SAFE = ['/', '/shop', '/combos', '/guide'];

/**
 * 홈 화면에 설치한 사이트는 앱처럼 며칠씩 안 꺼짐 → 아침에 다시 열면 새로 받아서
 * "어젯밤 잘 잤어요?"와 새로 배포한 화면이 보이게
 */
export default function useFreshMorning(reload = () => window.location.reload()) {
  useEffect(() => {
    let left = document.hidden ? Date.now() : null;
    const onChange = () => {
      if (document.hidden) {
        left = Date.now();
        return;
      }
      const long = left !== null && Date.now() - left >= AWAY;
      left = null;
      if (long && navigator.onLine !== false && SAFE.includes(window.location.pathname) && !usePreviewStore.getState().now && !usePlayer.getState().playing) reload();
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [reload]);
}
