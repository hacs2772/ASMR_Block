import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BlockLoader } from '@/components/BlockLoader';
import { Bench } from '@/components/brand/Bench';
import { GlassBlock, Glow, snapUnit } from '@/components/brand/GlassBlock';
import { Shelf, SHELF_LABEL, SHELF_TOP } from '@/components/brand/Shelf';
import { catalogApi, libraryApi, playlistApi } from '@/api/endpoints';
import type { Block, CategoryGroup } from '@/api/types';
import { Button, TextButton } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { formatMinutes } from '@/lib/format';
import { useAuth } from '@/store/auth';
import { colors, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { categoryLabel, shortName } from '@/lib/labels';

const FIRST_PICKS = ['tap', 'crinkle', 'whisper'];
const TARGET_SECONDS = 15 * 60;
/** 선반 한 줄에 블록 다섯 개, 블록 하나 = 두 칸 */
const PER_ROW = 5;
const STUDS = 2;

/** 트리거마다 대표 블록 1개: 바로 시작할 수 있게 무료 먼저, 그다음 많이 들은 순 */
function topOf(blocks: Block[], code: string) {
  return blocks
    .filter((b) => b.category?.groupCode === code)
    .sort((a, b) => Number(a.price > 0) - Number(b.price > 0) || b.playCount - a.playCount)[0];
}

/** 고른 대표 블록을 돌아가며 이어 붙여 15분 안팎의 첫 조합 */
export function starterSequence(picks: Block[]) {
  const seq: Block[] = [];
  let total = 0;
  for (let i = 0; picks.length > 0 && total < TARGET_SECONDS && seq.length < 8; i++) {
    const b = picks[i % picks.length];
    seq.push(b);
    total += b.duration;
  }
  return { seq, total };
}

/**
 * "어떤 소리에 팅글이 오세요?" 선반의 트리거 블록을 눌러 불을 켜면 첫 조합을 바로 쌓아 보여 주고,
 * "이걸로 바로 듣기" = 서버가 완성본까지 → 플레이어 / "직접 쌓기" = 무료 블록을 담고 편집기를 그 조합으로 (웹 QuickStart와 같은 모양).
 * 화면 양옆 끝까지 쓰는 부품이라 여백 없는 곳에 둠
 */
export function TriggerPicker() {
  const { t, i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: Infinity });
  const all = useQuery({ queryKey: ['blocks', 'picker'], queryFn: () => catalogApi.blocks({ size: 100, sort: 'popular' }) });
  const [picked, setPicked] = useState<string[]>(FIRST_PICKS);
  const [starting, setStarting] = useState(false);
  const [listening, setListening] = useState(false);

  const blocks = useMemo(() => all.data?.content ?? [], [all.data]);
  const groups = (categories.data ?? []).filter((g) => g.code && blocks.some((b) => b.category?.groupCode === g.code));
  const picks = useMemo(() => picked.map((code) => topOf(blocks, code)).filter((b): b is Block => !!b), [picked, blocks]);
  const { seq, total } = useMemo(() => starterSequence(picks), [picks]);
  const bench = useMemo(() => ({ main: seq.map((b) => ({ category: b.category, design: b.design, duration: b.duration })), mix: [] }), [seq]);
  const hasPaid = picks.some((b) => b.price > 0 && !b.owned);

  const toggle = (code: string) => setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code]));

  const start = async () => {
    if (!signedIn) return router.push('/login');
    setStarting(true);
    try {
      const toCollect = picks.filter((b) => !b.owned && b.price === 0);
      await Promise.all(toCollect.map((b) => libraryApi.add(b.id)));
      if (toCollect.length) {
        queryClient.invalidateQueries({ queryKey: ['library'] });
        queryClient.invalidateQueries({ queryKey: ['blocks'] });
      }
      const usable = seq.filter((b) => b.owned || b.price === 0);
      if (usable.length === 0) return notify(t('trigger.noUsable'), t('trigger.noUsableBody'));
      router.push({ pathname: '/editor/[id]', params: { id: 'new', start: usable.map((b) => b.id).join(',') } });
    } catch (e) {
      notify(t('trigger.addFailed'), (e as Error).message);
    } finally {
      setStarting(false);
    }
  };

  /** 바로 듣기: 서버가 무료 블록을 담고 조합을 쌓아 완성본까지 시작 → 플레이어가 다 되면 재생 */
  const listenNow = async () => {
    if (!signedIn) return router.push('/login');
    setListening(true);
    try {
      // 영어 화면이면 조합 이름도 영어로 (한국어는 서버가 정한 이름 그대로)
      const names = picked.map((code) => categoryLabel(groups.find((g) => g.code === code))).filter(Boolean).join(' · ');
      const title = i18n.language === 'en' ? t('trigger.comboTitle', { names }).slice(0, 100) : undefined;
      const combo = await playlistApi.quickStart(picked, 60, title);
      void queryClient.invalidateQueries({ queryKey: ['playlists'] });
      void queryClient.invalidateQueries({ queryKey: ['library'] });
      router.push({ pathname: '/player/[id]', params: { id: String(combo.id), autoplay: '1' } });
    } catch (e) {
      notify(t('trigger.buildFailed'), (e as Error).message);
    } finally {
      setListening(false);
    }
    return undefined;
  };

  if (all.isLoading || categories.isLoading) return <BlockLoader size="small" style={{ marginVertical: space.lg }} />;

  const rows: CategoryGroup[][] = [];
  for (let i = 0; i < groups.length; i += PER_ROW) rows.push(groups.slice(i, i + PER_ROW));
  return (
    <View>
      {rows.map((row) => <TriggerRow key={row[0].id} groups={row} picked={picked} onToggle={toggle} />)}

      <View testID="pick-result">
        {seq.length > 0 && <Bench combo={bench} u={20} s={1.5} h={5} width={width} on={0.6} style={{ marginTop: 10 }} />}
        <View style={styles.inset}>
          <Text style={styles.line}>
            {seq.length > 0 ? t('trigger.meta', { length: formatMinutes(total), count: seq.length }) : t('trigger.empty')}
          </Text>
          <Button title={t(signedIn ? 'trigger.listenNow' : 'trigger.loginListen')} onPress={() => void listenNow()}
            loading={listening} disabled={seq.length === 0} style={{ marginTop: 16 }} testID="pick-listen" />
          {hasPaid && <Text style={styles.note}>{t('trigger.paidNote')}</Text>}
          <View style={styles.links}>
            <TextButton title={t('trigger.buildSelf')} onPress={() => void start()} loading={starting} disabled={seq.length === 0} testID="pick-start" />
            <TextButton title={t('tingleTest.entry')} onPress={() => router.push('/tingle-test')} role="link" testID="pick-tingle-test" />
          </View>
        </View>
      </View>
    </View>
  );
}

/** 트리거 묶음마다 유리 블록 하나씩 놓인 선반 한 줄: 누르면 불이 켜짐 */
function TriggerRow({ groups, picked, onToggle }: { groups: CategoryGroup[]; picked: string[]; onToggle: (code: string) => void }) {
  const { i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const pitch = (width - space.page * 2) / PER_ROW;
  const u = snapUnit(Math.min(40, Math.floor(pitch / 2.42)));
  const lit = (g: CategoryGroup) => (picked.includes(g.code!) ? 1 : 0.24);
  // 짧은 이름을 블록 앞면 가운데 아래에 (좁은 휴대폰에서도 옆 이름과 안 붙게)
  const label = { width: pitch + 8, maxWidth: pitch + 8, marginLeft: STUDS * u / 2 - (pitch + 8) / 2, paddingTop: SHELF_LABEL * u, fontSize: i18n.language === 'en' ? 13 : 14 };
  return (
    <Shelf u={u} width={width} style={{ marginBottom: 6 }}>
      {groups.map((g, i) => (
        <Glow key={`g${g.id}`} kind="s" category={g} n={STUDS} u={u} on={lit(g)} style={{ left: space.page + i * pitch - 4 * u, top: (SHELF_TOP - 2.969) * u }} />
      ))}
      <View style={[styles.inset, { flexDirection: 'row', paddingTop: SHELF_TOP * u }]}>
        {groups.map((g) => (
          <Pressable key={g.id} accessibilityRole="button" accessibilityState={{ selected: picked.includes(g.code!) }} accessibilityLabel={categoryLabel(g)}
            onPress={() => onToggle(g.code!)} hitSlop={{ top: 16 }} style={{ width: pitch }} testID={`pick-${g.code}`}>
            <GlassBlock category={g} n={STUDS} u={u} on={lit(g)} />
            <Text numberOfLines={1} style={[styles.name, label, picked.includes(g.code!) && { color: colors.text }]}>{shortName(categoryLabel(g))}</Text>
          </Pressable>
        ))}
      </View>
    </Shelf>
  );
}

const styles = StyleSheet.create({
  inset: { paddingHorizontal: space.page },
  name: { color: colors.muted, lineHeight: 19, paddingBottom: 12, textAlign: 'center' },
  line: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 12 },
  note: { color: colors.faint, fontSize: 14, lineHeight: 21, marginTop: 12 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, marginTop: 8 },
});
