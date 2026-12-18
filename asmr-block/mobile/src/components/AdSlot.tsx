import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { adsApi } from '@/api/endpoints';
import { Text } from '@/components/AppText';
import { AdMobBanner } from '@/components/ads/AdMobBanner';
import type { IconName } from '@/components/ui';
import { adsAvailable } from '@/lib/adMob';
import { bannerChoice } from '@/lib/ads';
import { colors, radius, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/**
 * 홈 광고 자리 (듣는 화면에는 광고를 넣지 않음).
 * 서버가 광고를 켜고(GET /ads/config) 설치용 앱이면 구글 배너(AdMob), 뜨기 전·못 띄우면 우리 서비스 안내(자체 광고).
 * Expo Go·웹 미리보기·서버가 끈 동안(기본)은 우리 안내만 (docs/ads_guide.md)
 */
/** title·body = 사전 키 (ads.*) */
const HOUSE_ADS: { icon: IconName; title: string; body: string; href: Href; color: string }[] = [
  { icon: 'mic', title: 'ads.sellTitle', body: 'ads.sellBody', href: '/upload', color: colors.primary },
  { icon: 'gift', title: 'ads.freeTitle', body: 'ads.freeBody', href: '/explore', color: colors.success },
];

export function AdSlot({ index = 0 }: { index?: number }) {
  const available = adsAvailable();
  const config = useQuery({ queryKey: ['ads', 'config'], queryFn: adsApi.config, enabled: available, staleTime: 30 * 60_000, retry: false });
  const choice = available ? bannerChoice(config.data, Platform.OS, __DEV__) : null;
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const onShown = useCallback(() => setShown(true), []);
  const onFailed = useCallback(() => { setShown(false); setFailed(true); }, []);
  const google = choice != null && !failed;
  return (
    <View>
      {google ? <AdMobBanner choice={choice} onShown={onShown} onFailed={onFailed} /> : null}
      {google && shown ? null : <HouseAd index={index} />}
    </View>
  );
}

/** 우리 서비스 안내 (판매해 보기 · 무료 블록) */
function HouseAd({ index }: { index: number }) {
  const { t } = useTranslation();
  const ad = HOUSE_ADS[index % HOUSE_ADS.length];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('ads.a11y', { title: t(ad.title) })} onPress={() => router.push(ad.href)}
      style={({ pressed }) => [styles.ad, { borderColor: ad.color + '55' }, pressed && { opacity: 0.85 }]} testID={`ad-${index}`}>
      <View style={[styles.icon, { backgroundColor: ad.color + '26' }]}>
        <Ionicons name={ad.icon} size={20} color={ad.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>{t(ad.title)}</Text>
        <Text style={styles.body} numberOfLines={1}>{t(ad.body)}</Text>
      </View>
      <Text style={styles.label}>{t('ads.label')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ad: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md,
    backgroundColor: colors.card, borderWidth: 1, marginVertical: space.md,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 14, fontWeight: '700' },
  body: { color: colors.muted, fontSize: 12, marginTop: 2 },
  label: { position: 'absolute', top: 6, right: 8, color: colors.faint, fontSize: 9, fontWeight: '700' },
});
