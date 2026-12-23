import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { userApi } from '@/api/endpoints';
import type { User } from '@/api/types';
import { Text } from '@/components/AppText';
import { Button, Field, Label, TextButton } from '@/components/ui';
import { BIO_MAX, LINK_ICONS, linkSlots, typedLinkKind } from '@/lib/creatorLinks';
import { notify } from '@/lib/dialog';
import { useAuth } from '@/store/auth';
import { colors, display } from '@/theme';
import { Setting } from './Setting';

/**
 * 내 정보: 크리에이터 소개 꾸미기 (V28) — 프로필 사진 · 한 줄 소개 · 링크 3개 → 크리에이터 페이지.
 * 웹 components/profile/CreatorProfileCard.jsx와 같음 (사전 cprofile.* 글자까지 같음)
 */
export function CreatorProfileCard({ user }: { user: User }) {
  const { t } = useTranslation();
  const [bio, setBio] = useState(user.bio ?? '');
  const [links, setLinks] = useState(() => linkSlots(user.links));
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const u = await userApi.update({ bio: bio.trim(), links: links.map((l) => l.trim()).filter(Boolean) });
      useAuth.setState({ user: u });
      setBio(u.bio ?? '');
      setLinks(linkSlots(u.links));
      notify(t('cprofile.saved'));
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] });
    const media = result.canceled ? null : result.assets[0];
    if (!media) return;
    const form = new FormData();
    if (Platform.OS === 'web' && media.file) form.append('file', media.file);
    else form.append('file', { uri: media.uri, name: media.fileName ?? 'avatar.jpg', type: media.mimeType ?? 'image/jpeg' } as unknown as Blob);
    setPhotoBusy(true);
    try {
      useAuth.setState({ user: await userApi.uploadAvatar(form) });
      notify(t('cprofile.photoDone'));
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    try {
      useAuth.setState({ user: await userApi.removeAvatar() });
      notify(t('cprofile.photoRemoved'));
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <Setting title={t('cprofile.title')} hint={t('cprofile.hint')} testID="creator-profile">
      <View style={styles.photoRow}>
        {user.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={styles.avatar} accessibilityLabel={t('cprofile.avatarAlt', { nickname: user.nickname })}
            testID="cprofile-avatar" />
        ) : (
          <View style={[styles.avatar, styles.noAvatar]}><Text style={styles.initial}>{user.nickname.slice(0, 1)}</Text></View>
        )}
        <View style={styles.photoButtons}>
          <Button title={t('cprofile.changePhoto')} variant="secondary" compact onPress={() => void pickPhoto()} loading={photoBusy} testID="cprofile-photo" />
          {user.avatarUrl ? <TextButton title={t('cprofile.removePhoto')} onPress={() => void removePhoto()} disabled={photoBusy} testID="cprofile-photo-remove" /> : null}
        </View>
      </View>

      <Label hint={`${bio.length}/${BIO_MAX}`} style={{ marginTop: 28 }}>{t('cprofile.bio')}</Label>
      <Field value={bio} onChangeText={setBio} maxLength={BIO_MAX} placeholder={t('cprofile.bioPlaceholder')} accessibilityLabel={t('cprofile.bio')} testID="cprofile-bio" />

      <Label style={{ marginTop: 28 }}>{t('cprofile.links')}</Label>
      <View style={{ gap: 10 }}>
        {links.map((value, i) => (
          <View key={i} style={{ justifyContent: 'center' }}>
            <Field style={{ paddingLeft: 46 }} value={value} keyboardType="url" autoCapitalize="none" autoCorrect={false}
              onChangeText={(v) => setLinks((l) => l.map((x, j) => (j === i ? v : x)))}
              placeholder={t('cprofile.linkPlaceholder')} accessibilityLabel={`${t('cprofile.links')} ${i + 1}`} testID={`cprofile-link-${i}`} />
            <View style={styles.linkIcon}><Ionicons name={LINK_ICONS[typedLinkKind(value)]} size={18} color={colors.muted} /></View>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <Button title={t('cprofile.save')} onPress={() => void save()} loading={saving} testID="cprofile-save" />
        <TextButton title={t('cprofile.view')} role="link" onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(user.id) } })} />
      </View>
    </Setting>
  );
}

const styles = StyleSheet.create({
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  photoButtons: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20 },
  avatar: { width: 72, height: 72, borderRadius: 36 },
  noAvatar: { borderWidth: 1, borderColor: colors.hairStrong, alignItems: 'center', justifyContent: 'center' },
  initial: { ...display(28), color: colors.muted },
  linkIcon: { position: 'absolute', left: 15, pointerEvents: 'none' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 6, marginTop: 28 },
});
