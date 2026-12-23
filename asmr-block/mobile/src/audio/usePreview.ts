import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useFlicker, type Light } from '@/components/brand/light';
import { usePlayer } from './PlayerProvider';

/** 선반 위 블록의 평소 밝기 (안쪽 불씨만) */
export const REST_LIGHT = 0.36;

/**
 * 블록 미리듣기 (화면마다 하나). 미리듣기를 시작하면 완성본 재생은 잠시 멈춤.
 * 다른 화면으로 나가면 자동으로 멈춤. 들리는 블록에는 불이 켜지고 나머지는 어두워짐 (lightOf)
 */
export function usePreview() {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [lastId, setLastId] = useState<number | null>(null);
  const main = usePlayer();

  /** 무료·내 블록은 전체, 유료는 previewUrl(앞 30초) */
  const toggle = useCallback(
    (block: { id: number; fileUrl?: string | null; previewUrl?: string | null }) => {
      if (previewId === block.id && !status.didJustFinish) {
        player.pause();
        setPreviewId(null);
        return;
      }
      const url = block.fileUrl ?? block.previewUrl;
      if (!url) return;
      main.pause();
      player.replace(url);
      player.play();
      setPreviewId(block.id);
      setLastId(block.id);
    },
    [previewId, player, main, status.didJustFinish],
  );

  useFocusEffect(
    useCallback(() => () => {
      player.pause();
      setPreviewId(null);
    }, [player]),
  );

  // 끝까지 재생되면 미리듣기 표시를 끔
  const activeId = status.didJustFinish ? null : previewId;
  const flicker = useFlicker(activeId !== null, REST_LIGHT);
  // 마지막에 들은 블록은 멈춘 뒤에도 같은 불빛을 따라가야 스르르 꺼짐
  const lightOf = useCallback((id: number): Light => (id === lastId ? flicker : activeId !== null ? 0.1 : REST_LIGHT), [activeId, lastId, flicker]);
  return { previewId: activeId, lastId, toggle, lightOf, progress: status.duration ? status.currentTime / status.duration : 0 };
}
