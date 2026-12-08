import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { requestApi } from '@/api/endpoints';
import type { SoundRequest } from '@/api/types';
import { ReportFlag } from '@/components/ReportSheet';
import { confirm, notify } from '@/lib/dialog';
import { categoryLabel } from '@/lib/labels';
import { ago } from '@/lib/time';
import { useAuth } from '@/store/auth';
import { colors, plate, radius, space } from '@/theme';

/**
 * 요청 한 장: 글 · 트리거 묶음 · @쓴 사람 · "나도 N" · 답한 블록(누르면 그 크리에이터 페이지의 그 블록).
 * "녹음해서 올리기" = 블록 판매 탭에서 이 요청에 답하기 (웹 components/request/RequestCard.jsx와 같음)
 */
export function RequestCard({ request: r, onChange, onDelete }: {
  request: SoundRequest;
  onChange: (next: SoundRequest) => void;
  onDelete: (id: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const [busy, setBusy] = useState(false);

  const vote = async () => {
    if (!signedIn) {
      router.push('/login');
      return;
    }
    setBusy(true);
    try {
      const res = r.voted ? await requestApi.unvote(r.id) : await requestApi.vote(r.id);
      onChange({ ...r, votes: res.votes, voted: res.voted });
    } catch (e) {
      notify(t('requests.failed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!(await confirm(t('requests.confirmDelete'), r.text, t('requests.delete'), true))) return;
    try {
      await requestApi.remove(r.id);
      onDelete(r.id);
    } catch (e) {
      notify(t('requests.failed'), (e as Error).message);
    }
  };

  return (
    <View style={styles.card} testID={`request-${r.id}`}>
      <View style={styles.top}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.text}>{r.text}</Text>
          <View style={styles.meta}>
            {r.category ? (
              <View style={styles.cat}>
                <View style={[styles.swatch, { backgroundColor: r.category.color }]} />
                <Text style={styles.catText}>{categoryLabel(r.category)}</Text>
              </View>
            ) : null}
            {r.authorNickname ? <Text style={styles.metaText} numberOfLines={1}>@{r.authorNickname}</Text> : null}
            <Text style={styles.metaText}>{ago(r.at, undefined, i18n.language)}</Text>
          </View>
        </View>
        <Pressable onPress={() => void vote()} disabled={busy} accessibilityRole="button" accessibilityState={{ selected: r.voted }}
          accessibilityLabel={r.voted ? t('requests.unvote') : t('requests.vote')}
          style={[styles.vote, r.voted && styles.voteOn]} testID={`request-vote-${r.id}`}>
          <Ionicons name={r.voted ? 'hand-left' : 'hand-left-outline'} size={14} color={r.voted ? colors.white : colors.text} />
          <Text style={[styles.voteText, r.voted && { color: colors.white }]}>{t('requests.metoo', { count: r.votes })}</Text>
        </Pressable>
      </View>

      {r.answers.length > 0 ? (
        <View style={styles.answers} testID={`request-answers-${r.id}`}>
          {r.answers.map((a) => (
            <Pressable key={a.blockId} accessibilityRole="link"
              onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(a.uploaderId), block: String(a.blockId) } })}>
              <Text style={styles.answer}>
                <Text style={styles.answerBy}>{t('requests.answeredBy', { nickname: a.uploaderNickname ?? '' })} </Text>
                ‘{a.title}’
              </Text>
            </Pressable>
          ))}
          {r.answerCount > r.answers.length ? (
            <Text style={styles.metaText}>{t('requests.moreAnswers', { count: r.answerCount - r.answers.length })}</Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.foot}>
        <Pressable accessibilityRole="button" hitSlop={8} style={styles.record} testID={`request-record-${r.id}`}
          onPress={() => router.navigate({ pathname: '/upload', params: { request: String(r.id) } })}>
          <Ionicons name="cloud-upload-outline" size={13} color={colors.primaryText} />
          <Text style={styles.recordText}>{t('requests.record')}</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        {r.mine ? (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => void remove()} style={styles.record} testID={`request-delete-${r.id}`}>
            <Ionicons name="trash-outline" size={13} color={colors.faint} />
            <Text style={styles.deleteText}>{t('requests.delete')}</Text>
          </Pressable>
        ) : (
          <ReportFlag target={{ type: 'REQUEST', id: r.id, title: r.text }} size={13}
            owner={r.authorId ? { id: r.authorId, nickname: r.authorNickname } : null} testID={`report-request-${r.id}`} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...plate, padding: space.md, gap: space.sm },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  text: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 21 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 2, marginTop: 4 },
  cat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  catText: { color: colors.muted, fontSize: 12 },
  metaText: { color: colors.faint, fontSize: 12, flexShrink: 1 },
  vote: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 32, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  voteOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  voteText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  answers: { backgroundColor: colors.bg, borderRadius: radius.md, padding: space.sm, gap: 6 },
  answer: { color: colors.text, fontSize: 13, fontWeight: '700', lineHeight: 19 },
  answerBy: { color: colors.muted, fontWeight: '400' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  record: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  recordText: { color: colors.primaryText, fontSize: 12, fontWeight: '700' },
  deleteText: { color: colors.faint, fontSize: 12, fontWeight: '600' },
});
