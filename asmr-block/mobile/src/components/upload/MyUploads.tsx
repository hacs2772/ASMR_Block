import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { sellerApi } from '@/api/endpoints';
import { usePreview } from '@/audio/usePreview';
import type { MyUpload } from '@/api/types';
import { Text } from '@/components/AppText';
import { BlockLoader } from '@/components/BlockLoader';
import { GlassBlock, snapUnit } from '@/components/brand/GlassBlock';
import { EarningsCard } from '@/components/coin/EarningsCard';
import { LitDot, SectionTitle, TextButton } from '@/components/ui';
import { uploadLine } from '@/lib/creatorStats';
import { formatMinutes } from '@/lib/format';
import { studsOf } from '@/lib/glass';
import { categoryLabel, talkLabel } from '@/lib/labels';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { CreatorStats } from './CreatorStats';

/** 내가 올린 블록: 통계 · 판매 수익 · 블록마다 상태와 숫자 (웹 components/sell/MyUploads.jsx와 같은 내용) */
export function MyUploads() {
  const { t } = useTranslation();
  const user = useAuth((s) => s.user);
  const mine = useQuery({ queryKey: ['my-uploads'], queryFn: sellerApi.mine });
  const preview = usePreview();
  const list = mine.data?.content ?? [];
  // 처음 올린 사람에게 0뿐인 통계·수익이 방금 올린 블록보다 먼저 보이지 않게: 승인된 블록이 생기면
  const selling = list.some((u) => u.status === 'APPROVED');
  return (
    <View style={{ paddingHorizontal: space.page }}>
      <SectionTitle style={{ marginBottom: 4 }}>{t('upload.mine')}</SectionTitle>
      {user ? (
        <TextButton title={t('upload.myPage')} role="link" onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(user.id) } })} testID="my-creator-page" />
      ) : null}
      {selling ? <CreatorStats /> : null}
      {selling ? <EarningsCard /> : null}
      <View style={{ marginTop: 34 }}>
        {mine.isLoading ? <BlockLoader size="small" />
          : list.length === 0 ? <Text style={styles.empty}>{t('upload.mineEmpty')}</Text>
            : list.map((u) => <UploadRow key={u.id} upload={u} preview={preview} />)}
      </View>
    </View>
  );
}

const TONE = { PENDING: colors.warn, APPROVED: colors.text, REJECTED: colors.danger } as const;

/** 내가 올린 블록 한 줄: 누르면 고치기 화면, "들어 보기"는 음량을 맞춘 뒤 상점에서 어떻게 들리는지 (검수 중에도). 판매 중인 블록에만 불이 켜져 있음 */
function UploadRow({ upload: u, preview }: { upload: MyUpload; preview: ReturnType<typeof usePreview> }) {
  const { t } = useTranslation();
  const hidden = u.status === 'APPROVED' && !u.listed;
  const on = u.status === 'APPROVED' && !hidden;
  const size = snapUnit(16);
  const facts = [categoryLabel(u.category) || t('common.other'), talkLabel(u.talkType), u.recordedPlace].filter(Boolean).map((f) => f!.replace(/ /g, '\u00A0'));
  const listening = preview.previewId === u.id;
  const edit = () => router.push({ pathname: '/edit-upload/[id]', params: { id: String(u.id) } });
  return (
    <View style={styles.row}>
      <View style={styles.thumb}><GlassBlock category={u.category} cover={u.design?.coverUrl} n={Math.min(4, studsOf(u.duration))} u={size} on={listening ? 1 : on ? 0.75 : 0.08} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Pressable accessibilityRole="button" onPress={edit} style={({ pressed }) => pressed && { opacity: 0.7 }} testID={`upload-${u.id}`}>
          <Text style={styles.title} numberOfLines={2}>{u.title}</Text>
          <Text style={styles.meta}>
            {formatMinutes(u.duration)}, {u.price > 0 ? t('common.coins', { count: u.price }) : t('common.free')}
            <Text style={{ color: colors.faint }}> · {facts.join(' · ')}</Text>
          </Text>
          {u.status === 'APPROVED' && uploadLine(u) ? (
            <Text style={styles.meta} testID={`upload-numbers-${u.id}`}>{uploadLine(u).split(' · ').map((part) => part.replace(/ /g, '\u00A0')).join(' · ')}</Text>
          ) : null}
          {u.status === 'REJECTED' && u.reviewNote ? (
            <Text style={[styles.meta, { color: colors.danger }]} testID={`review-note-${u.id}`}>{t('upload.reviewNote', { note: u.reviewNote })}</Text>
          ) : null}
        </Pressable>
        <View style={styles.foot}>
          {on ? <LitDot /> : null}
          <Text style={[styles.status, { color: hidden ? colors.faint : TONE[u.status] }]} testID={hidden ? `unlisted-${u.id}` : `status-${u.id}`}>
            {hidden ? t('upload.unlisted') : t(`upload.status.${u.status}`)}
          </Text>
          <View style={styles.actions}>
            {u.fileUrl ? <TextButton title={t(listening ? 'upload.listenStop' : 'upload.listen')} onPress={() => preview.toggle(u)} testID={`listen-${u.id}`} /> : null}
            <TextButton title={t('upload.edit')} onPress={edit} accessibilityLabel={`${u.title}, ${t('upload.edit')}`} testID={`edit-${u.id}`} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { color: colors.muted, fontSize: 16, lineHeight: 24, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 20 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 18, paddingVertical: 18, borderTopWidth: 1, borderTopColor: colors.border },
  thumb: { width: 72, paddingLeft: 8, paddingTop: 14 },
  title: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  meta: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 2 },
  foot: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 9, marginTop: 6, minHeight: 28 },
  status: { fontSize: 14, lineHeight: 20 },
  actions: { marginLeft: 'auto', flexDirection: 'row', gap: 18 },
});
