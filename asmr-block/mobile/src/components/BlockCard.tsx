import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/AppText';
import type { Block } from '@/api/types';
import { BlockVideoModal } from '@/components/BlockVideoModal';
import { ReportFlag } from '@/components/ReportSheet';
import { Brick } from '@/components/editor/Brick';
import { useCategoryIcon } from '@/components/editor/useCategoryIcon';
import { formatDuration } from '@/lib/format';
import { shareLink, shareLinks } from '@/lib/share';
import { useAuth } from '@/store/auth';
import { categoryFallbackColor, colors, fonts, plate, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { groupLabel, talkLabel } from '@/lib/labels';
import { useHidden } from '@/store/hidden';
import { FeelTagLine } from '@/components/upload/FeelTags';
import { WishButton } from '@/components/WishButton';

type Props = {
  block: Block;
  previewing: boolean;
  onPreview: () => void;
  /** 요즘 뜨는 순위 */
  rank?: number;
  /** 한 줄 소개까지 보여줄지 (상점) */
  showNote?: boolean;
  /** 아래 오른쪽 버튼 (담기 등) */
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** 신고 깃발·공유·@닉네임 누르기 (업로드 미리보기에서는 끔). 신고는 내가 올린 블록에는 안 보임 */
  reportable?: boolean;
  /** 크리에이터 페이지 안: @닉네임을 빼고 녹음한 곳만 */
  hideCreator?: boolean;
};

const BRICK_H = 38;
const STUD_ROWS = 3;
const STUD_COLS = 8;

/** 블록 길이(소리 길이)만큼 상품 블록도 길게: 1분 ≈ 28px, 카드 안에 들어가게 */
export const productBrickWidth = (seconds: number) => Math.round(Math.min(132, Math.max(64, (seconds / 60) * 28)));

/** 테스트용 샘플 설명 앞의 표시는 카드에서 뺌 */
const noteOf = (b: Block) => (b.description ?? '').replace(/^\[[^\]]*\]\s*/, '');

/**
 * 블록 상품 카드: 레고 바닥판 위에 놓인 "소리 블록"이 주인공.
 * 블록 길이 = 소리 길이, 색 = 트리거, 아이콘 = 소분류, 블록 위에 길이. 왼쪽 위 가격표, 오른쪽 위 들어보기.
 * 아래 = 이름, 트리거·말소리, @크리에이터, 녹음한 곳, 담기
 */
export function BlockCard({ block, previewing, onPreview, rank, showNote, right, style, reportable = true, hideCreator = false }: Props) {
  const { t } = useTranslation();
  const iconOf = useCategoryIcon();
  const color = block.category?.color ?? categoryFallbackColor;
  const taste = block.price > 0 && !block.owned;
  const canPreview = !!(block.fileUrl ?? block.previewUrl);
  const [watching, setWatching] = useState(false);
  const closeVideo = () => { setWatching(false); if (previewing) onPreview(); };
  const group = groupLabel(block.category) || t('common.other');
  const me = useAuth((s) => s.user);
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const canReport = reportable && block.uploader.id !== me?.id;
  // 찜하기: 로그인했고, 아직 내 블록함에 없고, 내가 올린 블록이 아닐 때 (업로드 미리보기에서는 안 보임)
  const canWish = reportable && signedIn && !block.owned && block.uploader.id !== me?.id;
  const hidden = useHidden((s) => s.ids.includes(block.uploader.id));
  if (hidden) return null;
  return (
    <View style={[styles.card, style]} testID={`block-${block.id}`}>
      <View style={[styles.plate, { backgroundColor: color + '1F' }]}>
        {/* 레고 바닥판 돌기 */}
        <View style={styles.studs} pointerEvents="none">
          {Array.from({ length: STUD_ROWS }, (_, r) => (
            <View key={r} style={styles.studRow}>
              {Array.from({ length: STUD_COLS }, (_, c) => (
                <View key={c} style={[styles.plateStud, { backgroundColor: color + '33' }]} />
              ))}
            </View>
          ))}
        </View>
        <Brick color={color} width={productBrickWidth(block.duration)} height={BRICK_H} icon={iconOf(block.category)}
          title={formatDuration(block.duration)} minutes={block.duration / 60} labelMinWidth={60} style={styles.product}
          design={block.design && { ...block.design, hasVideo: false }} />
        {block.design?.hasVideo && (
          <Pressable accessibilityRole="button" accessibilityLabel={t('block.videoA11y', { title: block.title })} disabled={!block.design.videoUrl}
            onPress={() => { setWatching(true); if (!previewing && canPreview) onPreview(); }} hitSlop={6} style={styles.video} testID={`watch-${block.id}`}>
            <Ionicons name="videocam" size={11} color={colors.white} />
            <Text style={styles.videoText}>{block.design.videoUrl ? t('block.watchVideo') : t('common.video')}</Text>
          </Pressable>
        )}
        <View style={styles.tag}>
          <View style={styles.tagHole} />
          <Text style={styles.tagText}>{block.price > 0 ? t('common.coins', { count: block.price }) : t('common.free')}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(previewing ? 'block.a11yStop' : taste ? 'block.a11yTaste' : 'block.a11yListen', { title: block.title })}
          onPress={onPreview}
          disabled={!canPreview}
          hitSlop={8}
          style={[styles.listen, previewing && styles.listenOn, !canPreview && { opacity: 0.4 }]}
        >
          <Ionicons name={previewing ? 'pause' : 'play'} size={11} color={previewing ? colors.white : colors.text} />
          {taste ? <Text style={[styles.listenText, previewing && { color: colors.white }]}>{t('block.sec30')}</Text> : null}
        </Pressable>
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {rank ? <Text style={styles.rank}>{t('block.rank', { rank })}</Text> : null}{block.title}
        </Text>
        {/* 영어는 트리거 이름이 길어서 두 줄까지 (한국어는 한 줄에 들어감). 이름 중간("No / talking")이 아니라 " · " 앞뒤에서만 줄바꿈 */}
        <Text style={styles.tags} numberOfLines={2}>
          <Text style={{ color }}>■ </Text>{keepTogether(group)}<Text style={styles.talk}> · {keepTogether(talkLabel(block.talkType))}</Text>
        </Text>
        <FeelTagLine tags={block.tags} />
        <View style={styles.byRow}>
          {hideCreator ? <View style={{ flex: 1 }} /> : reportable ? (
            <Pressable accessibilityRole="link" accessibilityLabel={t('block.creatorA11y', { nickname: block.uploader.nickname })} hitSlop={6} style={{ flexShrink: 1, marginRight: 'auto' }}
              onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(block.uploader.id) } })} testID={`creator-link-${block.id}`}>
              <Text style={styles.by} numberOfLines={1}>@{block.uploader.nickname}</Text>
            </Pressable>
          ) : <Text style={[styles.by, { marginRight: 'auto' }]} numberOfLines={1}>@{block.uploader.nickname}</Text>}
          {canWish ? <WishButton block={block} size={13} /> : null}
          {reportable ? (
            <Pressable onPress={() => void shareLink(block.title, shareLinks.block(block.id), t('block.shareText', { title: block.title, nickname: block.uploader.nickname }))}
              hitSlop={10} accessibilityRole="button" accessibilityLabel={t('block.shareA11y', { title: block.title })} testID={`share-block-${block.id}`} style={{ padding: 2 }}>
              <Ionicons name="share-social-outline" size={13} color={colors.faint} />
            </Pressable>
          ) : null}
          {canReport ? (
            <ReportFlag target={{ type: 'BLOCK', id: block.id, title: block.title }} owner={block.uploader} size={13} testID={`report-block-${block.id}`} />
          ) : null}
        </View>
        {block.recordedPlace ? (
          <View style={styles.placeRow}>
            <Ionicons name="location" size={11} color={colors.faint} />
            <Text style={styles.place} numberOfLines={1}>{block.recordedPlace}</Text>
          </View>
        ) : null}
        {showNote && noteOf(block) ? <Text style={styles.note} numberOfLines={2}>{noteOf(block)}</Text> : null}
        {right ? <View style={styles.foot}>{right}</View> : null}
      </View>
      {block.design?.videoUrl ? (
        <BlockVideoModal title={block.title} videoUrl={block.design.videoUrl} visible={watching} onClose={closeVideo} />
      ) : null}
    </View>
  );
}

/** 띄어쓰기를 줄바꿈 안 되는 띄어쓰기로 (한 이름이 두 줄로 갈라지지 않게) */
const keepTogether = (text: string | null | undefined) => (text ?? '').replace(/ /g, '\u00A0');

const styles = StyleSheet.create({
  video: {
    position: 'absolute', left: 8, top: 8, flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.7)',
  },
  videoText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  card: { ...plate, overflow: 'hidden' },
  plate: { height: 92, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  studs: { position: 'absolute', left: 10, right: 10, top: 10, bottom: 10, justifyContent: 'space-between' },
  studRow: { flexDirection: 'row', justifyContent: 'space-between' },
  plateStud: { width: 9, height: 9, borderRadius: 4.5 },
  product: { marginTop: 14, marginRight: 4 },
  /** 종이 가격표 (웹 .price-tag와 같은 모양) */
  tag: {
    position: 'absolute', top: 7, left: 7, flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingLeft: 5, paddingRight: 8, height: 22, borderTopLeftRadius: 3, borderBottomLeftRadius: 3,
    borderTopRightRadius: 9, borderBottomRightRadius: 9, backgroundColor: colors.paper, transform: [{ rotate: '-3deg' }],
  },
  tagHole: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.plate },
  tagText: { color: colors.bg, fontSize: 14, lineHeight: 18, fontFamily: fonts.display },
  listen: {
    position: 'absolute', top: 7, right: 7, flexDirection: 'row', alignItems: 'center', gap: 3,
    height: 22, minWidth: 22, paddingHorizontal: 6, borderRadius: 11, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)',
  },
  listenOn: { backgroundColor: colors.primary },
  listenText: { color: colors.text, fontSize: 10, fontWeight: '700' },
  body: { padding: space.md, paddingTop: 10, gap: 2, flex: 1 },
  rank: { color: colors.primaryText, fontWeight: '800' },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  tags: { color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 1 },
  talk: { color: colors.faint, fontWeight: '400' },
  byRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  by: { color: colors.muted, fontSize: 12, flexShrink: 1 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  place: { color: colors.faint, fontSize: 11, flexShrink: 1 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  foot: { marginTop: 'auto', paddingTop: space.sm, alignItems: 'flex-start' },
});
