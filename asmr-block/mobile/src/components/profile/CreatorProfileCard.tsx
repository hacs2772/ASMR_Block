import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { userApi } from '@/api/endpoints';
import type { User } from '@/api/types';
import { Text } from '@/components/AppText';
import { Button } from '@/components/ui';
import { BIO_MAX, LINK_ICONS, linkSlots, typedLinkKind } from '@/lib/creatorLinks';
import { notify } from '@/lib/dialog';
import { useAuth } from '@/store/auth';
import { colors, plate, radius, space } from '@/theme';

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
    <View style={styles.card} testID="creator-profile">
      <Text style={styles.title}>{t('cprofile.title')}</Text>
      <Text style={styles.note}>{t('cprofile.hint')}</Text>

      <View style={styles.photoRow}>
        {user.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={styles.avatar} accessibilityLabel={t('cprofile.avatarAlt', { nickname: user.nickname })}
            testID="cprofile-avatar" />
        ) : (
          <Ionicons name="person-circle" size={64} color={colors.faint} />
        )}
        <View style={styles.photoButtons}>
          <Button title={t('cprofile.changePhoto')} icon="camera-outline" variant="secondary" compact onPress={() => void pickPhoto()}
            loading={photoBusy} testID="cprofile-photo" />
          {user.avatarUrl ? (
            <Button title={t('cprofile.removePhoto')} icon="trash-outline" variant="ghost" compact onPress={() => void removePhoto()}
              disabled={photoBusy} testID="cprofile-photo-remove" />
          ) : null}
        </View>
      </View>

      <View style={styles.labelRow}>
        <Text style={styles.label}>{t('cprofile.bio')}</Text>
        <Text style={styles.count}>{bio.length}/{BIO_MAX}</Text>
      </View>
      <TextInput style={styles.input} value={bio} onChangeText={setBio} maxLength={BIO_MAX}
        placeholder={t('cprofile.bioPlaceholder')} placeholderTextColor={colors.faint} accessibilityLabel={t('cprofile.bio')}
        testID="cprofile-bio" />

      <Text style={[styles.label, { marginTop: space.sm }]}>{t('cprofile.links')}</Text>
      {links.map((value, i) => (
        <View key={i} style={styles.linkRow}>
          <Ionicons name={LINK_ICONS[typedLinkKind(value)]} size={18} color={colors.muted} />
          <TextInput style={styles.input} value={value} keyboardType="url" autoCapitalize="none" autoCorrect={false}
            onChangeText={(v) => setLinks((l) => l.map((x, j) => (j === i ? v : x)))}
            placeholder={t('cprofile.linkPlaceholder')} placeholderTextColor={colors.faint}
            accessibilityLabel={`${t('cprofile.links')} ${i + 1}`} testID={`cprofile-link-${i}`} />
        </View>
      ))}

      <View style={styles.actions}>
        <Button title={t('cprofile.save')} onPress={() => void save()} loading={saving} testID="cprofile-save" />
        <Button title={t('cprofile.view')} variant="ghost" compact
          onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(user.id) } })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.lg, gap: space.sm },
  title: { color: colors.text, fontSize: 15, fontWeight: '800' },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  photoButtons: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  avatar: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: colors.border },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  label: { color: colors.text, fontSize: 13, fontWeight: '700' },
  count: { color: colors.faint, fontSize: 12 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: {
    flex: 1, minWidth: 0, backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    color: colors.text, fontSize: 14, paddingHorizontal: space.md, paddingVertical: 10,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.sm },
});
