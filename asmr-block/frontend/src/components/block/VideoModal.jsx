import React, { useEffect } from 'react';
import { create } from 'zustand';
import { useTranslation } from 'react-i18next';
import { usePreviewStore } from '../../hooks/usePreview';
import Dialog from '../common/Dialog';

/** 블록 영상 보기 (상점·블록함에서 "영상 보기"): 영상은 소리 없이, 소리는 블록 음원으로 같이 */
export const useVideoModal = create((set) => ({
  block: null,
  open: (block) => set({ block }),
  close: () => set({ block: null }),
}));

export function VideoModal() {
  const { t } = useTranslation();
  const { block, close } = useVideoModal();
  useEffect(() => {
    if (!block) return undefined;
    // 소리는 블록 음원 미리듣기로 (무료·내 블록은 전체, 유료는 앞 30초)
    const preview = usePreviewStore.getState();
    if (preview.playingId !== block.id) preview.toggle(block);
    return () => usePreviewStore.getState().stop();
  }, [block]);
  if (!block?.design?.videoUrl) return null;

  return (
    <Dialog wide bare center onClose={close} label={t('block.videoTitle', { title: block.title })} testId="video-modal">
      <video src={block.design.videoUrl} className="aspect-video w-full bg-black" autoPlay muted loop playsInline />
      <div className="px-6 py-5">
        <p className="text-[18px] font-medium">{block.title}</p>
        <p className="mt-0.5 text-[15px] text-muted">{t('block.videoNote')}</p>
      </div>
    </Dialog>
  );
}
