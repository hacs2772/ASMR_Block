import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { requestApi } from '@/api/endpoints';
import type { SoundRequest } from '@/api/types';
import { ReportFlag } from '@/components/ReportSheet';
import { Chip, LitDot, TextButton } from '@/components/ui';
import { confirm, notify } from '@/lib/dialog';
import { categoryLabel } from '@/lib/labels';
import { ago } from '@/lib/time';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';

/**
 * 요청 한 줄: 글 · 트리거 묶음 · @쓴 사람 · "나도 N" · 답한 블록(누르면 그 크리에이터 페이지의 그 블록).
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

  const about = [r.category ? categoryLabel(r.category) : null, r.authorNickname ? `@${r.authorNickname}` : null, ago(r.at, undefined, i18n.language)].filter(Boolean).join(' · ');
  return (
    <View style={styles.row} testID={`request-${r.id}`}>
      <View style={styles.top}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.text}>{r.text}</Text>
          <Text style={styles.about}>{about}</Text>
        </View>
        <Chip label={t('requests.metoo', { count: r.votes })} accessibilityLabel={`${t('requests.metoo', { count: r.votes })}, ${t('requests.vote')}`} active={r.voted} small
          onPress={() => void vote()} disabled={busy} testID={`request-vote-${r.id}`} />
      </View>

      {r.answers.length > 0 ? (
        <View style={styles.answers} testID={`request-answers-${r.id}`}>
          {r.answers.map((a) => (
            <Pressable key={a.blockId} accessibilityRole="link" style={({ pressed }) => [styles.answer, pressed && { opacity: 0.6 }]}
              onPress={() => router.push({ pathname: '/creator/[id]', params: { id: String(a.uploaderId), block: String(a.blockId) } })}>
              <LitDot style={{ marginTop: 9 }} />
              <Text style={styles.answerText}>
                <Text style={styles.answerTitle}>{a.title}</Text>
                {'  '}{t('requests.answeredBy', { nickname: a.uploaderNickname ?? '' })}
              </Text>
            </Pressable>
          ))}
          {r.answerCount > r.answers.length ? <Text style={styles.about}>{t('requests.moreAnswers', { count: r.answerCount - r.answers.length })}</Text> : null}
        </View>
      ) : null}

      <View style={styles.foot}>
        <TextButton title={t('requests.record')} onPress={() => router.navigate({ pathname: '/upload', params: { request: String(r.id) } })} testID={`request-record-${r.id}`} />
        {r.mine ? (
          <Pressable accessibilityRole="button" onPress={() => void remove()} style={styles.quiet} testID={`request-delete-${r.id}`}>
            <Text style={styles.quietText}>{t('requests.delete')}</Text>
          </Pressable>
        ) : (
          <ReportFlag target={{ type: 'REQUEST', id: r.id, title: r.text }} size={16}
            owner={r.authorId ? { id: r.authorId, nickname: r.authorNickname } : null} testID={`report-request-${r.id}`} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginHorizontal: space.page, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 18, paddingBottom: 8 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  text: { color: colors.text, fontSize: 17, lineHeight: 25 },
  about: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 4 },
  answers: { marginTop: 10 },
  answer: { flexDirection: 'row', gap: 10, minHeight: 36, paddingVertical: 4 },
  answerText: { flex: 1, color: colors.muted, fontSize: 15, lineHeight: 23 },
  answerTitle: { color: colors.primaryText, textDecorationLine: 'underline' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 20, marginTop: 4 },
  quiet: { minHeight: 44, justifyContent: 'center' },
  quietText: { color: colors.faint, fontSize: 14, lineHeight: 20 },
});
