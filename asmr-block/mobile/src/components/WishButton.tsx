import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { wishApi } from '@/api/endpoints';
import type { Block } from '@/api/types';
import { notify } from '@/lib/dialog';
import { colors } from '@/theme';

/**
 * 블록 찜하기 하트 (V25): 나중에 사거나 담으려고. 내 블록함에 들어오면 서버가 찜에서 뺌.
 * 찜 목록 쿼리 키 ['wishlist'] (웹 components/block/WishButton.jsx와 같음)
 */
export function WishButton({ block, size = 17 }: { block: Block; size?: number }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // 누른 뒤의 값 (누르기 전에는 서버가 준 값)
  const [picked, setPicked] = useState<boolean | null>(null);
  const wished = picked ?? !!block.wished;
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      if (wished) await wishApi.remove(block.id);
      else await wishApi.add(block.id);
      setPicked(!wished);
      void queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    } catch (e) {
      notify(t('wish.failed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable onPress={() => void toggle()} disabled={busy} hitSlop={5} accessibilityRole="button" accessibilityState={{ selected: wished }}
      accessibilityLabel={wished ? t('wish.remove', { title: block.title }) : t('wish.add', { title: block.title })}
      testID={`wish-${block.id}`} style={{ width: 28, height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={wished ? 'heart' : 'heart-outline'} size={size} color={wished ? colors.primaryText : colors.faint} />
    </Pressable>
  );
}
