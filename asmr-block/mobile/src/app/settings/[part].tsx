import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { userApi } from '@/api/endpoints';
import { Text } from '@/components/AppText';
import { LoginNeeded } from '@/components/LoginNeeded';
import { CreatorProfileCard } from '@/components/profile/CreatorProfileCard';
import { Following } from '@/components/profile/Following';
import { HiddenCreators } from '@/components/profile/HiddenCreators';
import { InviteCard } from '@/components/profile/InviteCard';
import { SettingAlone } from '@/components/profile/Setting';
import { Wishlist } from '@/components/profile/Wishlist';
import { Button, Field } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';

/** 화면마다 머리글 (사전) */
const TITLES = {
  wishlist: 'wish.title', invite: 'invite.title', following: 'follow.listTitle', hidden: 'hide.listTitle', creator: 'cprofile.title', nickname: 'profile.nickname',
} as const;
export type SettingPart = keyof typeof TITLES;

/** 내 정보에서 한 줄을 누르면 열리는 화면 (찜한 블록 · 친구 초대 · 팔로우 · 숨긴 크리에이터 · 크리에이터 소개 · 닉네임) */
export default function SettingScreen() {
  const { t } = useTranslation();
  const { part } = useLocalSearchParams<{ part: SettingPart }>();
  const status = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const title = <Stack.Screen options={{ title: t(TITLES[part] ?? 'nav.profile') }} />;
  if (status === 'guest') return <>{title}<LoginNeeded /></>;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {title}
      <SettingAlone value>
        {part === 'wishlist' ? <Wishlist /> : null}
        {part === 'invite' ? <InviteCard /> : null}
        {part === 'following' ? <Following /> : null}
        {part === 'hidden' ? <HiddenCreators /> : null}
        {part === 'creator' && user ? <CreatorProfileCard key={user.id} user={user} /> : null}
        {part === 'nickname' && user ? <NicknameForm current={user.nickname} /> : null}
      </SettingAlone>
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
    <View style={styles.inset}>
      <Field value={value} onChangeText={setValue} maxLength={20} accessibilityLabel={t('profile.nickname')} placeholder={t('profile.nickname')}
        returnKeyType="done" onSubmitEditing={() => void save()} testID="nickname-input" />
      <Text style={styles.hint}>{t('auth.nicknameHint')}</Text>
      <Button title={t('profile.nicknameSave')} style={{ marginTop: 20 }} onPress={() => void save()} loading={saving} disabled={!changed} testID="nickname-save" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 14, paddingBottom: 48 },
  inset: { marginHorizontal: space.page },
  hint: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 10 },
});
