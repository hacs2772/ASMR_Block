import { useQueries, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { queries } from '@/api/queries';
import { usePlayer } from '@/audio/PlayerProvider';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { BlockLoader } from '@/components/BlockLoader';
import { BedtimeReminder } from '@/components/profile/BedtimeReminder';
import { ClaimAccount } from '@/components/profile/ClaimAccount';
import { Setting } from '@/components/profile/Setting';
import { SleepWeek } from '@/components/sleep/SleepWeek';
import { Button, ListGroup, ListRow } from '@/components/ui';
import { useAfter } from '@/hooks/useAfter';
import { API_URL } from '@/lib/config';
import { confirm, notify } from '@/lib/dialog';
import { LanguageSwitch } from '@/locales/LanguageSwitch';
import type { SettingPart } from '@/app/settings/[part]';
import { useAuth } from '@/store/auth';
import { colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 내 정보의 칸들을 모두 받았는지. 하나씩 뜨면 아래 칸이 밀려서 한 번에 보여 줌 (느려도 1.5초까지만 기다림) */
function usePartsReady(enabled: boolean) {
  const loading = useQueries({
    queries: [
      { ...queries.sleepWeek, enabled }, { ...queries.wishlist, enabled }, { ...queries.wallet, enabled },
      { ...queries.following, enabled }, { ...queries.hiddenCreators, enabled },
    ],
    combine: (results) => results.some((q) => q.isLoading),
  });
  return useAfter(1500) || !loading;
}

/**
 * 내 정보: 이름 → (베타 손님이면 내 계정으로 만들기) → 최근 7일 잠 기록 → 잘 시간 알림(앱만) → 설정 앱 같은 목록
 * (찜한 블록 · 내 코인 · 친구 초대 / 팔로우 · 숨긴 크리에이터 · 크리에이터 소개 / 닉네임 · 언어 / 로그아웃 · 작은 "회원 탈퇴").
 * 줄을 누르면 app/settings/[part]로. 연결된 서버 주소는 개발할 때만 (설치용 앱을 쓰는 사람에게는 필요 없는 정보)
 */
export default function ProfileScreen() {
  const { t } = useTranslation();
  const { status, user, logout, deleteAccount } = useAuth();
  const player = usePlayer();
  const beta = useBetaOpen();
  const { claim } = useLocalSearchParams<{ claim?: string }>();
  const signedIn = status === 'signedIn';
  const ready = usePartsReady(signedIn);
  const wishes = useQuery({ ...queries.wishlist, enabled: signedIn }).data;
  const wallet = useQuery({ ...queries.wallet, enabled: signedIn }).data;
  const following = useQuery({ ...queries.following, enabled: signedIn }).data;
  const hidden = useQuery({ ...queries.hiddenCreators, enabled: signedIn }).data;
  const count = (list?: unknown[]) => (list?.length ? String(list.length) : null);
  const open = (part: SettingPart) => router.push({ pathname: '/settings/[part]', params: { part } });

  const handleLogout = async () => {
    player.stop();
    await logout();
  };

  const handleDelete = async () => {
    const ok = await confirm(t('profile.leaveTitle'), t('profile.leaveConfirm'), t('profile.leaveOk'), true);
    if (!ok) return;
    try {
      player.stop();
      await deleteAccount();
      notify(t('profile.left'));
    } catch (e) {
      notify(t('profile.leaveFailed'), (e as Error).message);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      {signedIn && user ? (
        <View style={styles.head}>
          <Text style={styles.nickname}>{user.nickname}</Text>
          <Text style={styles.email}>{user.guest ? t('claim.guest') : user.email}{user.role === 'ADMIN' ? ` · ${t('profile.admin')}` : ''}</Text>
        </View>
      ) : signedIn ? (
        // 로그인은 돼 있는데 내 정보를 아직 못 받음 (점검 중·인터넷 끊김) → 다시 되면 저절로 채워짐
        <View style={styles.head} testID="profile-waiting"><BlockLoader size="small" /></View>
      ) : (
        <View style={styles.head}>
          <Text style={styles.prompt}>{t('profile.loginPrompt')}</Text>
          <BetaLoginButton style={{ marginTop: 22 }} />
          <Button title={t('profile.login')} variant={beta ? 'secondary' : 'primary'} onPress={() => router.push('/login')} style={{ marginTop: beta ? 14 : 22 }} />
          <Button title={t('profile.signup')} variant="secondary" onPress={() => router.push('/signup')} style={{ marginTop: 12 }} />
        </View>
      )}

      {ready ? null : <BlockLoader style={{ marginTop: 30 }} />}
      {/* 기다리는 동안에도 안 보이게 그려 둠: 휴대폰에서 읽어 오는 칸(잘 시간 알림)까지 준비된 채로 나타나게 */}
      <View style={ready ? undefined : styles.waiting}>
        {signedIn ? <ClaimAccount open={claim === '1'} /> : null}
        {signedIn ? <SleepWeek /> : null}
        <BedtimeReminder />
        {signedIn ? (
          <View style={styles.groups}>
            <ListGroup>
              <ListRow first title={t('wish.title')} value={count(wishes)} onPress={() => open('wishlist')} testID="open-wishlist" />
              <ListRow title={t('coin.title')} value={wallet ? t('common.coins', { count: wallet.balance }) : null} valueTestID="wallet-balance" onPress={() => router.push('/coins')} testID="open-coins" />
              <ListRow title={t('invite.title')} onPress={() => open('invite')} testID="open-invite" />
            </ListGroup>
            <ListGroup>
              <ListRow first title={t('follow.listTitle')} value={count(following)} onPress={() => open('following')} testID="open-following" />
              {hidden?.length ? <ListRow title={t('hide.listTitle')} value={count(hidden)} onPress={() => open('hidden')} testID="open-hidden" /> : null}
              <ListRow title={t('cprofile.title')} onPress={() => open('creator')} testID="open-creator-profile" />
            </ListGroup>
          </View>
        ) : null}

        <View style={styles.groups}>
          <ListGroup testID="language-card">
            {user ? <ListRow first title={t('profile.nickname')} value={user.nickname} onPress={() => open('nickname')} testID="open-nickname" /> : null}
            <ListRow first={!user} title={t('lang.label')}><LanguageSwitch /></ListRow>
          </ListGroup>
          {signedIn ? (
            <>
              <ListGroup><ListRow first role="button" title={t('profile.logout')} color={colors.primaryText} onPress={() => void handleLogout()} testID="logout" /></ListGroup>
              <Pressable accessibilityRole="button" onPress={() => void handleDelete()} hitSlop={8} style={styles.leave} testID="leave">
                <Text style={styles.leaveText}>{t('profile.leave')}</Text>
              </Pressable>
            </>
          ) : null}
        </View>

        {__DEV__ ? (
          <Setting title={t('profile.server')} hint={t('profile.serverHint')}>
            <Text style={styles.server} selectable>{API_URL}</Text>
          </Setting>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  head: { marginHorizontal: space.page, paddingBottom: 34 },
  waiting: { display: 'none' },
  nickname: display(32, 1.25),
  prompt: display(26, 1.35),
  email: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 4 },
  groups: { marginHorizontal: space.page, marginBottom: 22, gap: 22 },
  leave: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', marginLeft: 16, marginTop: -8 },
  leaveText: { color: colors.faint, fontSize: 15, lineHeight: 21 },
  server: { color: colors.text, fontSize: 15, lineHeight: 22 },
});
