import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { ApiError } from '@/api/client';
import { coinApi, libraryApi } from '@/api/endpoints';
import type { Block } from '@/api/types';
import { askToBuy } from '@/components/coin/askToBuy';
import { notify } from '@/lib/dialog';
import { useAuth } from '@/store/auth';
import { TextButton } from '@/components/ui';
import { colors } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 담기 버튼: 담기(무료) / 담음 / 빼기(내 블록함의 무료 블록) / 코인으로 사기(유료, 확인 창) */
export function BlockCollectButton({ block, inLibraryView = false }: { block: Block; inLibraryView?: boolean }) {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['blocks'] });
    queryClient.invalidateQueries({ queryKey: ['library'] });
    // 담거나 사면 서버가 찜에서 뺌
    queryClient.invalidateQueries({ queryKey: ['wishlist'] });
  };
  const add = useMutation({
    mutationFn: () => libraryApi.add(block.id),
    onSuccess: refresh,
    onError: (e) => notify(t('block.addFailed'), (e as Error).message),
  });
  const buy = useMutation({
    mutationFn: async () => (await askToBuy(queryClient, { kind: 'block', title: block.title, price: block.price }))
      ? coinApi.purchase(block.id, block.price) : null,
    onSuccess: (result) => {
      if (!result) return;
      queryClient.setQueryData(['wallet'], result.wallet);
      refresh();
      notify(t('coin.boughtTitle'), t('coin.bought', { title: block.title }));
    },
    onError: (e) => {
      // 그사이 가격이 올랐으면 사지 않음 → 카드를 새 가격으로
      if (e instanceof ApiError && e.code === 'PRICE_CHANGED') refresh();
      notify(e instanceof ApiError && e.code === 'NOT_ENOUGH_COINS' ? t('coin.shortTitle') : t('coin.buyFailed'), (e as Error).message);
    },
  });
  const remove = useMutation({
    mutationFn: () => libraryApi.remove(block.id),
    onSuccess: refresh,
    onError: (e) => notify(t('block.removeFailed'), (e as Error).message),
  });

  if (block.owned) {
    if (inLibraryView && block.price === 0) {
      return <TextButton title={t('block.remove')} color={colors.muted} accessibilityLabel={t('block.removeA11y', { title: block.title })}
        onPress={() => remove.mutate()} loading={remove.isPending} testID={`remove-${block.id}`} />;
    }
    return <Text style={styles.owned}>{block.price > 0 ? t('block.mine') : t('block.inBox')}</Text>;
  }
  if (block.price > 0) {
    return <TextButton title={t('coin.buyShort', { count: block.price })} accessibilityLabel={t('coin.buyA11y', { title: block.title, count: block.price })}
      onPress={() => (signedIn ? buy.mutate() : router.push('/login'))} loading={buy.isPending} testID={`buy-${block.id}`} />;
  }
  return <TextButton title={t('block.add')} accessibilityLabel={t('block.addA11y', { title: block.title })}
    onPress={() => (signedIn ? add.mutate() : router.push('/login'))} loading={add.isPending} testID={`collect-${block.id}`} />;
}

const styles = StyleSheet.create({
  owned: { color: colors.faint, fontSize: 15, lineHeight: 44 },
});
