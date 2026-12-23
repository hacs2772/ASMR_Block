import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { LINK_ICONS, linkInfo } from '@/lib/creatorLinks';
import { colors } from '@/theme';

/** 크리에이터 페이지: 링크 (누르면 브라우저·그 앱으로, 웹 components/common/CreatorLinks.jsx와 같음) */
export function CreatorLinks({ links, nickname }: { links?: string[] | null; nickname: string }) {
  const { t } = useTranslation();
  const items = (links ?? []).flatMap((url) => {
    const info = linkInfo(url);
    return info ? [{ url, ...info }] : [];
  });
  if (!items.length) return null;
  return (
    <View style={styles.row} accessibilityLabel={t('cprofile.linksA11y', { nickname })} testID="creator-links">
      {items.map((item) => (
        <Pressable key={item.url} accessibilityRole="link" accessibilityLabel={item.label} onPress={() => void Linking.openURL(item.url)}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]} testID="creator-link">
          <Ionicons name={LINK_ICONS[item.kind]} size={17} color={colors.muted} />
          <Text style={styles.text} numberOfLines={1}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, maxWidth: 240 },
  text: { color: colors.muted, fontSize: 15, lineHeight: 21, flexShrink: 1 },
});
