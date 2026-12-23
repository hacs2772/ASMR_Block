import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { sellerApi } from '@/api/endpoints';
import type { MyUpload, TalkType, UploadEditRequest } from '@/api/types';
import { BlockLoader } from '@/components/BlockLoader';
import { Button, EmptyState, Field, Label, SettingRow, TextTabs, Toggle } from '@/components/ui';
import { EnglishFields, type EnglishText } from '@/components/upload/EnglishFields';
import { FeelTagPicker, MAX_FEEL_TAGS } from '@/components/upload/FeelTags';
import { PRICE_STEPS, TALKS } from '@/components/upload/UploadForm';
import { notify } from '@/lib/dialog';
import { talkLabel } from '@/lib/labels';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';

/**
 * 내가 올린 블록 고치기 (웹 EditUpload와 같은 칸): 이름·한 줄 소개·녹음한 곳·말소리·가격 + 영어 칸 + 상점에 보이기.
 * 돌려보낸 블록은 저장하면 다시 검수를 받아요
 */
export default function EditUploadScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mine = useQuery({ queryKey: ['my-uploads'], queryFn: sellerApi.mine });
  const upload = mine.data?.content.find((u) => String(u.id) === id);
  if (mine.isLoading) return <View style={styles.screen}><BlockLoader style={{ marginTop: 60 }} /></View>;
  if (!upload) return <View style={styles.screen}><EmptyState title={t('upload.editMissing')} /></View>;
  return <EditForm upload={upload} key={upload.id} />;
}

function EditForm({ upload }: { upload: MyUpload }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const policy = useQuery({ queryKey: ['upload-policy'], queryFn: sellerApi.policy, staleTime: 10 * 60_000 });
  const maxPrice = policy.data?.maxPrice ?? 100;
  const [title, setTitle] = useState(upload.title);
  const [note, setNote] = useState(upload.description ?? '');
  const [place, setPlace] = useState(upload.recordedPlace ?? '');
  const [talkType, setTalkType] = useState<TalkType>(upload.talkType);
  const [price, setPrice] = useState(upload.price);
  const [listed, setListed] = useState(upload.listed);
  const [tagIds, setTagIds] = useState<number[]>((upload.tags ?? []).map((tg) => tg.id));
  const [english, setEnglish] = useState<EnglishText>({
    titleEn: upload.titleEn ?? '', recordedPlaceEn: upload.recordedPlaceEn ?? '', descriptionEn: upload.descriptionEn ?? '',
  });
  const rejected = upload.status === 'REJECTED';
  const prices = [...new Set([...PRICE_STEPS.filter((p) => p <= maxPrice), price])].sort((a, b) => a - b);

  const save = useMutation({
    mutationFn: () => {
      const body: UploadEditRequest = {
        title: title.trim(), description: note, recordedPlace: place, talkType, price, tagIds, ...english,
        ...(upload.status === 'APPROVED' ? { listed } : {}),
      };
      return sellerApi.update(upload.id, body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-uploads'] });
      void queryClient.invalidateQueries({ queryKey: ['blocks'] });
      notify(rejected ? t('upload.resubmitted') : t('upload.saved'));
      router.back();
    },
    onError: (e) => notify(t('upload.saveFailed'), (e as Error).message),
  });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {rejected ? <Text style={styles.warn}>{t('upload.editRejectedHint')}</Text> : null}
      <Label>{t('upload.name')}</Label>
      <Field value={title} onChangeText={setTitle} maxLength={100} accessibilityLabel={t('upload.name')} testID="edit-title" />
      <Label hint={t('upload.optional')} style={styles.label}>{t('upload.place')}</Label>
      <Field value={place} onChangeText={setPlace} maxLength={60} placeholder={t('upload.placePh')} accessibilityLabel={t('upload.place')} />
      <Label hint={t('upload.optional')} style={styles.label}>{t('upload.note')}</Label>
      <Field value={note} onChangeText={setNote} maxLength={80} placeholder={t('upload.notePh')} accessibilityLabel={t('upload.note')} />

      <Label style={[styles.label, { marginBottom: 0 }]}>{t('upload.talk')}</Label>
      <TextTabs wrap edge={0} value={talkType} onChange={setTalkType} items={TALKS.map((k) => ({ key: k, label: talkLabel(k) }))} />

      <Label hint={t('feel.hint', { count: MAX_FEEL_TAGS })} style={styles.label}>{t('feel.label')}</Label>
      <FeelTagPicker value={tagIds} onChange={setTagIds} />

      <Label style={[styles.label, { marginBottom: 0 }]}>{t('upload.price')}</Label>
      <TextTabs wrap edge={0} value={String(price)} onChange={(p) => setPrice(Number(p))}
        items={prices.map((p) => ({ key: String(p), label: p === 0 ? t('common.free') : t('common.coins', { count: p }), testID: `edit-price-${p}` }))} />

      <EnglishFields value={english} onChange={setEnglish} initiallyOpen={!!(upload.titleEn || upload.descriptionEn || upload.recordedPlaceEn)} style={{ marginTop: 26 }} />

      {upload.status === 'APPROVED' ? (
        <SettingRow title={t('upload.listed')} hint={t('upload.listedHint')} style={{ borderTopWidth: 0, marginTop: 10 }}>
          <Toggle value={listed} onChange={setListed} label={t('upload.listed')} testID="edit-listed" />
        </SettingRow>
      ) : null}

      <Button title={rejected ? t('upload.editResubmit') : t('upload.editSave')} loading={save.isPending}
        disabled={!title.trim()} onPress={() => save.mutate()} style={{ marginTop: 24 }} testID="edit-save" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.page, paddingTop: 18, paddingBottom: 48 },
  label: { marginTop: 30 },
  warn: { color: colors.warn, fontSize: 15, lineHeight: 22, marginBottom: 24 },
});
