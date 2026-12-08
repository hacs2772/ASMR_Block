import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { wishApi } from '@/api/endpoints';
import { usePreview } from '@/audio/usePreview';
import { BlockCard } from '@/components/BlockCard';
import { BlockCollectButton } from '@/components/BlockCollectButton';
import { Button } from '@/components/ui';
import { colors, plate, space } from '@/theme';

/**
 * 내 정보 "찜한 블록" (V25): 하트를 누른 블록을 옆으로 넘겨 보고 담기·사기.
 * 내 블록함에 들어온 블록은 서버가 찜에서 뺌 (웹 components/profile/Wishlist.jsx와 같음). 쿼리 키 ['wishlist']
 */
export function Wishlist() {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['wishlist'], queryFn: wishApi.list });
  const preview = usePreview();
  const list = query.data ?? [];
  if (!query.data) return null;
  return (
    <View style={styles.card} testID="wishlist">
      <View style={styles.head}>
        <Text style={styles.title}>{t('wish.title')}</Text>
        {list.length > 0 && <Text style={styles.count}>{t('wish.count', { count: list.length })}</Text>}
      </View>
      {list.length === 0 ? (
        <>
          <Text style={styles.note}>{t('wish.empty')}</Text>
          <Button title={t('wish.goShop')} variant="secondary" compact onPress={() => router.navigate('/explore')} style={{ alignSelf: 'flex-start' }} />
        </>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {list.map((b) => (
            <BlockCard key={b.id} block={b} style={styles.item} previewing={preview.previewId === b.id} onPreview={() => preview.toggle(b)}
              right={<BlockCollectButton block={b} />} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { color: colors.text, fontSize: 15, fontWeight: '800' },
  count: { color: colors.faint, fontSize: 12 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  row: { gap: 10, paddingTop: 2 },
  item: { width: 168 },
});
