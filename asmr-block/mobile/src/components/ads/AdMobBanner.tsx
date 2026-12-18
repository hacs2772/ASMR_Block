import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { prepareAds, type Gma } from '@/lib/adMob';
import type { BannerChoice } from '@/lib/ads';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/**
 * 구글 배너 광고 하나 (홈 광고 자리만, 듣는 화면에는 안 넣음). 동의·시작은 lib/adMob.ts prepareAds.
 * onShown = 광고가 떴음 · onFailed = 못 띄움(동의 안 함·광고 없음·오류) → 부모가 우리 안내를 보여 줌
 */
export function AdMobBanner({ choice, onShown, onFailed }: { choice: BannerChoice; onShown: () => void; onFailed: () => void }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [G, setG] = useState<Gma | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    void prepareAds().then((m) => {
      if (!alive) return;
      if (m) setG(m);
      else onFailed();
    });
    return () => { alive = false; };
  }, [onFailed]);

  if (!G) return null;
  const unitId = choice.test ? G.TestIds.ADAPTIVE_BANNER : choice.unit;
  return (
    <View style={[styles.box, loaded && styles.shown]} testID="ad-google">
      {loaded ? <Text style={styles.label}>{t('ads.label')}</Text> : null}
      <G.BannerAd
        unitId={unitId}
        size={G.BannerAdSize.INLINE_ADAPTIVE_BANNER}
        width={Math.max(280, Math.floor(width - space.lg * 2))}
        maxHeight={100}
        onAdLoaded={() => { setLoaded(true); onShown(); }}
        onAdFailedToLoad={() => onFailed()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center' },
  shown: { marginVertical: space.md, gap: 4 },
  label: { alignSelf: 'flex-end', color: colors.faint, fontSize: 9, fontWeight: '700' },
});
