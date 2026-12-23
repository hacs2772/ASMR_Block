import { BottomTabBar, Tabs } from 'expo-router/tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeEdge } from '@/components/brand/Bench';
import { BrandTitle } from '@/components/Brand';
import { WelcomeGuide } from '@/components/guide/GuideHost';
import { HeaderActions } from '@/components/HeaderActions';
import { MiniPlayer } from '@/components/MiniPlayer';
import { LitDot } from '@/components/ui';
import { colors, fonts, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 아래 탭은 글자만: 고른 탭 위에 작은 불빛 하나 */
const tabDot = ({ focused }: { focused: boolean }) => <View style={styles.dot}>{focused && <LitDot size={5} />}</View>;

export default function TabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <>
    <Tabs
      // 탭 바 위에 미니 플레이어. 화면 내용은 탭 바 바로 위에서 어둠으로 스르르
      tabBar={(props) => (
        <View>
          <FadeEdge side="bottom" size={26} style={{ bottom: undefined, top: -26 }} />
          <MiniPlayer />
          <BottomTabBar {...props} />
        </View>
      )}
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleContainerStyle: { marginHorizontal: space.page },
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -0.7 },
        tabBarStyle: { backgroundColor: colors.bg, borderTopWidth: 0, elevation: 0, height: 60 + insets.bottom, paddingTop: 4 },
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarIconStyle: { height: 12 },
        tabBarLabelStyle: { fontSize: 15, lineHeight: 21, marginTop: 2 },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarIcon: tabDot,
        sceneStyle: { backgroundColor: colors.bg },
        headerRight: () => <HeaderActions />,
      }}
    >
      {/* 아래 탭 5칸: 홈 · 상점 · 추천 · 만들기 · 판매 (알림·도움말·내 정보는 오른쪽 위) */}
      <Tabs.Screen name="index" options={{ title: t('nav.home'), headerTitle: () => <BrandTitle /> }} />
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
  dot: { width: 20, height: 12, alignItems: 'center', justifyContent: 'center' },
});
