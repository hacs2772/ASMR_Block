import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';
import { tonightApi } from '@/api/endpoints';
import { Button, Field, TextButton } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { tonightDoneMessage, tonightExamples } from '@/lib/tonight';
import { useAuth } from '@/store/auth';
import { colors, radius } from '@/theme';

/**
 * 오늘 밤 조합 (홈): "어떤 밤이 좋아요?" 한 줄 → AI(켜져 있으면)나 낱말로 트리거를 골라 두 줄 조합을 쌓고 플레이어로.
 * 평소엔 칸 하나만, 누르면 예시와 버튼이 펼쳐짐. 한 줄 없이 "내 취향대로"도 됨. 플레이어 위에 어떻게 쌓았는지 한 줄(notice) — 웹 components/home/Tonight.jsx와 같은 흐름
 */
export function TonightCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const info = useQuery({ queryKey: ['tonight', 'info', signedIn], queryFn: tonightApi.info });
  const [prompt, setPrompt] = useState('');
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState<'prompt' | 'taste' | null>(null);
  const ai = !!info.data?.ai;
  const max = info.data?.maxPromptLength ?? 80;
  const left = info.data?.aiLeftToday;
  const open = opened || !!prompt;

  const make = async (withPrompt: boolean) => {
    if (busy) return;
    if (!signedIn) {
      router.push('/login');
      return;
    }
    setBusy(withPrompt ? 'prompt' : 'taste');
    try {
      const result = await tonightApi.make(withPrompt ? prompt : '', 60);
      void queryClient.invalidateQueries({ queryKey: ['playlists'] });
      void queryClient.invalidateQueries({ queryKey: ['library'] });
      void queryClient.invalidateQueries({ queryKey: ['tonight'] });
      router.push({
        pathname: '/player/[id]',
        params: { id: String(result.playlist.id), autoplay: '1', notice: tonightDoneMessage(result) },
      });
    } catch (e) {
      notify(t('tonight.failed'), (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View testID="tonight">
      <Field value={prompt} onChangeText={setPrompt} maxLength={max} placeholder={t('home.tonightAsk')} accessibilityLabel={t('tonight.inputLabel')}
        accessibilityHint={t('home.tonightHint')} style={styles.input} onFocus={() => setOpened(true)}
        returnKeyType="go" onSubmitEditing={() => { if (prompt.trim()) void make(true); }} testID="tonight-input" />
      {open ? (
        <>
          <View style={styles.examples} accessibilityLabel={t('tonight.examplesLabel')}>
            {tonightExamples().map((ex) => (
              <Pressable key={ex} accessibilityRole="button" onPress={() => setPrompt(ex.slice(0, max))} style={styles.example} testID="tonight-example">
                <Text style={styles.exampleText}>{ex}</Text>
              </Pressable>
            ))}
          </View>
          <Button title={busy === 'prompt' ? t('tonight.building') : t('tonight.go')} onPress={() => void make(true)}
            loading={busy === 'prompt'} disabled={!prompt.trim() || !!busy} testID="tonight-go" />
          <Text style={styles.note}>
            {ai ? (left != null ? t('tonight.aiNoteLeft', { count: left }) : t('tonight.aiNote')) : t('tonight.wordsNote')}
          </Text>
        </>
      ) : <Text style={styles.note}>{t('home.tonightHint')}</Text>}
      <TextButton title={busy === 'taste' ? t('tonight.building') : t('tonight.taste')} onPress={() => void make(false)}
        loading={busy === 'taste'} disabled={!!busy} testID="tonight-taste" />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 58, borderRadius: radius.lg, paddingHorizontal: 18 },
  examples: { paddingTop: 8, paddingBottom: 14 },
  example: { minHeight: 42, justifyContent: 'center' },
  exampleText: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  note: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 10 },
});
