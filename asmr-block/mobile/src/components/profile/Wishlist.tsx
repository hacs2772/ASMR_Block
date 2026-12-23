import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { wishApi } from '@/api/endpoints';
import { usePreview } from '@/audio/usePreview';
import { BlockScroller } from '@/components/BlockShelf';
import { TextButton } from '@/components/ui';
import { colors, space } from '@/theme';
import { Setting } from './Setting';

/**
 * 내 정보 "찜한 블록" (V25): 하트를 누른 블록이 옆으로 넘기는 선반 한 줄에. 여기서 듣고 담기·사기.
 * 내 블록함에 들어온 블록은 서버가 찜에서 뺌 (웹 components/profile/Wishlist.jsx와 같음). 쿼리 키 ['wishlist']
 */
export function Wishlist() {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['wishlist'], queryFn: wishApi.list });
  const preview = usePreview();
  const list = query.data ?? [];
  if (!query.data) return null;
  if (list.length === 0) {
    return (
      <Setting title={t('wish.title')} hint={t('wish.empty')} testID="wishlist">
        <TextButton title={t('wish.goShop')} onPress={() => router.navigate('/explore')} style={{ marginTop: -8 }} />
      </Setting>
    );
  }
  return (
    <View style={{ paddingBottom: 30 }} testID="wishlist">
      <Setting title={t('wish.title')} right={<Text style={styles.count}>{t('wish.count', { count: list.length })}</Text>} style={{ paddingBottom: 0 }} />
      <BlockScroller blocks={list} preview={preview} />
    </View>
  );
}

const styles = StyleSheet.create({
  count: { color: colors.faint, fontSize: 15, lineHeight: 22, marginRight: space.xs },
});
