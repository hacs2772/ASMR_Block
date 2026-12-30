import { BottomTabBar, Tabs } from 'expo-router/tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Frost } from '@/components/Frost';
import { WelcomeGuide } from '@/components/guide/GuideHost';
import { MiniPlayer } from '@/components/MiniPlayer';
import { TabHeader } from '@/components/TabScreen';
import { LitDot } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { useBars } from '@/store/bars';
import { colors } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 아래 탭은 글자만: 고른 탭 위에 작은 불빛 하나 */
const tabDot = ({ focused }: { focused: boolean }) => <View style={styles.dot}>{focused && <LitDot size={5} />}</View>;

export default function TabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <>
    <Tabs
      // 탭 바와 그 위의 작은 플레이어는 화면 위에 떠 있고, 내용은 그 뒤로 비치며 지나감 (높이는 components/TabScreen이 비워 둠)
      tabBar={(props) => (
        <View style={styles.bars} testID="bottom-bars" onLayout={(e) => useBars.setState({ bottom: Math.round(e.nativeEvent.layout.height) })}>
          <MiniPlayer />
          <View>
            <Frost style={styles.barLine} />
            <BottomTabBar {...props} />
          </View>
        </View>
      )}
      screenListeners={{ tabPress: tick }}
      screenOptions={({ route }) => ({
        headerTransparent: true,
        header: ({ options }) => <TabHeader name={route.name} title={String(options.headerTitle ?? '')} />,
        tabBarStyle: { backgroundColor: 'transparent', borderTopWidth: 0, elevation: 0, height: 56 + insets.bottom, paddingTop: 3 },
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarIconStyle: { height: 11 },
        tabBarLabelStyle: { fontSize: 15, lineHeight: 21, marginTop: 1 },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarIcon: tabDot,
        sceneStyle: { backgroundColor: colors.bg },
      })}
    >
      {/* 아래 탭 5칸: 홈 · 상점 · 추천 · 만들기 · 판매 (알림·도움말·내 정보는 오른쪽 위) */}
      <Tabs.Screen name="index" options={{ title: t('nav.home'), headerTitle: t('nav.home') }} />
      <Tabs.Screen name="explore" options={{ title: t('nav.shop'), headerTitle: t('nav.shopTitle') }} />
      <Tabs.Screen name="combos" options={{ title: t('nav.combos'), headerTitle: t('nav.combosTitle') }} />
      <Tabs.Screen name="library" options={{ title: t('nav.edit'), headerTitle: t('nav.editTitle') }} />
      <Tabs.Screen name="upload" options={{ title: t('nav.sell'), headerTitle: t('nav.sellTitle') }} />
    </Tabs>
    {/* 처음 켰을 때 한 번: 담기 → 끌어서 쌓기 → 시간 정하기 → 듣기 */}
    <WelcomeGuide />
    </>
  );
}

const styles = StyleSheet.create({
  bars: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hair },
  dot: { width: 20, height: 11, alignItems: 'center', justifyContent: 'center' },
});
