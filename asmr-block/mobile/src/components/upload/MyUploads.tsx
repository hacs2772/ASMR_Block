import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { sellerApi } from '@/api/endpoints';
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
  const list = mine.data?.content ?? [];
  return (
    <View style={{ paddingHorizontal: space.page }}>
      <SectionTitle style={{ marginBottom: 4 }}>{t('upload.mine')}</SectionTitle>
      {user ? (
        <TextButton title={t('upload.myPage')} role="link" onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(user.id) } })} testID="my-creator-page" />
      ) : null}
      {list.length > 0 ? <CreatorStats /> : null}
      <EarningsCard />
      <View style={{ marginTop: 34 }}>
        {mine.isLoading ? <BlockLoader size="small" />
          : list.length === 0 ? <Text style={styles.empty}>{t('upload.mineEmpty')}</Text>
            : list.map((u) => <UploadRow key={u.id} upload={u} />)}
      </View>
    </View>
  );
}

const TONE = { PENDING: colors.warn, APPROVED: colors.text, REJECTED: colors.danger } as const;

/** 내가 올린 블록 한 줄: 누르면 고치기 화면. 판매 중인 블록에만 불이 켜져 있음 */
function UploadRow({ upload: u }: { upload: MyUpload }) {
  const { t } = useTranslation();
  const hidden = u.status === 'APPROVED' && !u.listed;
  const on = u.status === 'APPROVED' && !hidden;
  const size = snapUnit(16);
  const facts = [categoryLabel(u.category) || t('common.other'), talkLabel(u.talkType), u.recordedPlace].filter(Boolean).map((f) => f!.replace(/ /g, '\u00A0'));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('upload.editA11y', { title: u.title })}
      onPress={() => router.push({ pathname: '/edit-upload/[id]', params: { id: String(u.id) } })}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]} testID={`upload-${u.id}`}>
      <View style={styles.thumb}><GlassBlock category={u.category} cover={u.design?.coverUrl} n={Math.min(4, studsOf(u.duration))} u={size} on={on ? 0.75 : 0.08} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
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
        <View style={styles.foot}>
          {on ? <LitDot /> : null}
          <Text style={[styles.status, { color: hidden ? colors.faint : TONE[u.status] }]} testID={hidden ? `unlisted-${u.id}` : `status-${u.id}`}>
            {hidden ? t('upload.unlisted') : t(`upload.status.${u.status}`)}
          </Text>
          <View style={styles.edit}><Text style={styles.editText}>{t('upload.edit')}</Text></View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  empty: { color: colors.muted, fontSize: 16, lineHeight: 24, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 20 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 18, paddingVertical: 18, borderTopWidth: 1, borderTopColor: colors.border },
  thumb: { width: 72, paddingLeft: 8, paddingTop: 14 },
  title: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  meta: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 2 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 6, minHeight: 28 },
  status: { fontSize: 14, lineHeight: 20 },
  edit: { marginLeft: 'auto', borderBottomWidth: 1, borderBottomColor: colors.underline },
  editText: { color: colors.primaryText, fontSize: 15, lineHeight: 21 },
});
