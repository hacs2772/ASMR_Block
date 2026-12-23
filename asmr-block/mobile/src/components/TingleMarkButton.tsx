import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { tingleApi } from '@/api/endpoints';
import type { PlaylistDetail } from '@/api/types';
import { LitDot } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { blocksPlayingAt } from '@/lib/tingleTest';
import { useAuth } from '@/store/auth';
import { colors, radius } from '@/theme';

/**
 * 플레이어 "팅글 왔어요": 지금 나오는 블록(첫째 줄 + 둘째 줄)에 표시 (V26, 웹 TingleMarkButton과 같음).
 * 하루에 한 블록 한 번만 세고, 같은 블록에서 다시 누르면 표시를 지움.
 * 표시는 요즘 팅글 많이 오는 블록·크리에이터 통계·내 취향에 쓰임
 */
export function TingleMarkButton({ playlist, seconds }: { playlist: PlaylistDetail; seconds: number }) {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const [marked, setMarked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const now = blocksPlayingAt(playlist, seconds);
  const on = now.length > 0 && now.every((b) => marked.includes(b.blockId));

  const press = async () => {
    if (busy) return;
    if (!signedIn) {
      notify(t('tingleMark.loginFirst'));
      return;
    }
    if (!now.length) {
      notify(t('tingleMark.nothing'));
      return;
    }
    setBusy(true);
    try {
      const ids = now.map((b) => b.blockId);
      if (on) {
        await tingleApi.unmark(ids);
        setMarked((m) => m.filter((id) => !ids.includes(id)));
        notify(t('tingleMark.undone'));
      } else {
        const res = await tingleApi.mark(ids, playlist.id);
        if (!res.marked.length) {
          notify(t('tingleMark.own'));
          return;
        }
        setMarked((m) => [...new Set([...m, ...res.marked])]);
        notify(t('tingleMark.done', { title: now.filter((b) => res.marked.includes(b.blockId)).map((b) => b.title).join(' · ') }));
      }
    } catch (e) {
      notify(t('tingleMark.failed'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on, busy }} accessibilityLabel={t('tingleMark.button')} accessibilityHint={t('tingleMark.hint')}
      onPress={() => void press()} testID="tingle-mark" style={({ pressed }) => [styles.mark, on && styles.on, pressed && { opacity: 0.8 }]}>
      <LitDot size={7} lit={on} color={on ? colors.primary : colors.borderStrong} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{t('tingleMark.button')}</Text>
        <Text style={styles.hint}>{t('tingleMark.hint')}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mark: {
    flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderColor: colors.hairStrong, borderRadius: radius.lg,
    paddingHorizontal: 18, paddingVertical: 12, minHeight: 64,
  },
  on: { borderColor: colors.litLineStrong, backgroundColor: colors.primarySoft },
  title: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20 },
});
