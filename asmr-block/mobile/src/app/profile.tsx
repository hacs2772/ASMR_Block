import { useQueries } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { userApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import { usePlayer } from '@/audio/PlayerProvider';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { BlockLoader } from '@/components/BlockLoader';
import { WalletCard } from '@/components/coin/WalletCard';
import { BedtimeReminder } from '@/components/profile/BedtimeReminder';
import { ClaimAccount } from '@/components/profile/ClaimAccount';
import { CreatorProfileCard } from '@/components/profile/CreatorProfileCard';
import { Following } from '@/components/profile/Following';
import { HiddenCreators } from '@/components/profile/HiddenCreators';
import { InviteCard } from '@/components/profile/InviteCard';
import { Setting } from '@/components/profile/Setting';
import { Wishlist } from '@/components/profile/Wishlist';
import { SleepWeek } from '@/components/sleep/SleepWeek';
import { Button, Field, Label } from '@/components/ui';
import { useAfter } from '@/hooks/useAfter';
import { API_URL } from '@/lib/config';
import { confirm, notify } from '@/lib/dialog';
import { LanguageSwitch } from '@/locales/LanguageSwitch';
import { useAuth } from '@/store/auth';
import { colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/** 내 정보의 칸들을 모두 받았는지. 하나씩 뜨면 아래 칸이 밀려서 한 번에 보여 줌 (느려도 1.5초까지만 기다림) */
function usePartsReady(enabled: boolean) {
  const loading = useQueries({
    queries: [
      { ...queries.sleepWeek, enabled }, { ...queries.wishlist, enabled }, { ...queries.wallet, enabled },
      { ...queries.invite, enabled }, { ...queries.following, enabled }, { ...queries.hiddenCreators, enabled },
    ],
    combine: (results) => results.some((q) => q.isLoading),
  });
  return useAfter(1500) || !loading;
}

/**
 * 내 정보 (웹 pages/ProfilePage.jsx와 같은 순서, 상자 없이 얇은 선으로 나눔): (베타 손님이면 내 계정으로 만들기 →) 최근 7일 잠 기록 → 잘 시간 알림(앱만) → 찜한 블록
 * → 내 코인 → 친구 초대 → 팔로우한 크리에이터 → 크리에이터 소개 → 숨긴 크리에이터 → 계정(닉네임 · 언어 · 로그아웃 · 작은 "회원 탈퇴").
 * 연결된 서버 주소는 개발할 때만 (설치용 앱을 쓰는 사람에게는 필요 없는 정보)
 */
export default function ProfileScreen() {
  const { t } = useTranslation();
  const { status, user, logout, deleteAccount } = useAuth();
  const player = usePlayer();
  const beta = useBetaOpen();
  const { claim } = useLocalSearchParams<{ claim?: string }>();
  const signedIn = status === 'signedIn';
  const ready = usePartsReady(signedIn);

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
          <>
            <Wishlist />
            <WalletCard />
            <InviteCard />
            <Following />
            {user ? <CreatorProfileCard key={user.id} user={user} /> : null}
            <HiddenCreators />
          </>
        ) : null}

        <Setting title={t(signedIn ? 'profile.account' : 'lang.label')} testID="language-card">
          {signedIn && user ? <NicknameForm current={user.nickname} /> : null}
          <View style={styles.lang}>
            {signedIn ? <Text style={styles.langLabel}>{t('lang.label')}</Text> : null}
            <LanguageSwitch />
          </View>
          {signedIn ? (
            <View style={styles.out}>
              <Button title={t('profile.logout')} variant="secondary" onPress={() => void handleLogout()} testID="logout" />
              <Pressable accessibilityRole="button" onPress={() => void handleDelete()} hitSlop={8} style={styles.leave} testID="leave">
                <Text style={styles.leaveText}>{t('profile.leave')}</Text>
              </Pressable>
            </View>
          ) : null}
        </Setting>

        {__DEV__ ? (
          <Setting title={t('profile.server')} hint={t('profile.serverHint')}>
            <Text style={styles.server} selectable>{API_URL}</Text>
          </Setting>
        ) : null}
      </View>
    </ScrollView>
  );
}

/** 닉네임 바꾸기 (블록·조합에 @닉네임으로 보임, 2~20자) */
function NicknameForm({ current }: { current: string }) {
  const { t } = useTranslation();
  const [value, setValue] = useState(current);
  const [saving, setSaving] = useState(false);
  const trimmed = value.trim();
  const changed = trimmed !== current && trimmed.length >= 2;

  const save = async () => {
    if (!changed || saving) return;
    setSaving(true);
    try {
      const u = await userApi.update({ nickname: trimmed });
      useAuth.setState({ user: u });
      notify(t('profile.nicknameSaved'));
    } catch (e) {
      notify(t('profile.nicknameFailed'), (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <Label>{t('profile.nickname')}</Label>
      <View style={styles.nickRow}>
        <Field style={{ flex: 1, minWidth: 0 }} value={value} onChangeText={setValue} maxLength={20} accessibilityLabel={t('profile.nickname')} placeholder={t('profile.nickname')}
          returnKeyType="done" onSubmitEditing={() => void save()} testID="nickname-input" />
        <Button title={t('profile.nicknameSave')} variant="secondary" onPress={() => void save()} loading={saving} disabled={!changed} testID="nickname-save" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  head: { marginHorizontal: space.page, paddingBottom: 34 },
  waiting: { display: 'none' },
  nickname: display(32, 1.25),
  prompt: display(26, 1.35),
  email: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 4 },
  nickRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lang: { flexDirection: 'row', alignItems: 'center', columnGap: 24, marginTop: 18 },
  langLabel: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', paddingBottom: 8 },
  out: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginTop: 20 },
  leave: { minHeight: 44, justifyContent: 'center' },
  leaveText: { color: colors.faint, fontSize: 15, lineHeight: 21 },
  server: { color: colors.text, fontSize: 15, lineHeight: 22 },
});
