import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { BlockLoader } from '@/components/BlockLoader';
import { libraryApi, playlistApi } from '@/api/endpoints';
import { canDownload, removeTrack } from '@/audio/downloads';
import { usePlayer } from '@/audio/PlayerProvider';
import { useMixPreview } from '@/audio/useMixPreview';
import { snapUnit } from '@/components/brand/GlassBlock';
import { ActionPanel } from '@/components/editor/ActionPanel';
import { BlockBox } from '@/components/editor/BlockBox';
import { Board, BOARD_HEIGHT } from '@/components/editor/Board';
import { board, useDrag } from '@/components/editor/drag';
import { DragGhost } from '@/components/editor/DragGhost';
import { LayerVolume, ListenRow } from '@/components/editor/EditorCards';
import { EditorGuide } from '@/components/guide/GuideHost';
import { LoginNeeded } from '@/components/LoginNeeded';
import { Button, EmptyState, IconButton, PlayButton, SettingRow, TextButton, Toggle } from '@/components/ui';
import { confirm, notify } from '@/lib/dialog';
import { useAuth } from '@/store/auth';
import {
  autoTitle, cycleLength, editorBlockOf, formatLength, listenOptionLabel, mainLayout, MAX_TOTAL_SECONDS, toSaveRequest, useEditor,
} from '@/store/editor';
import { colors, fonts, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import i18n from '@/locales';

/** 나무판 말고 한 화면에 늘 보여야 하는 것들의 높이: 이름 줄 · 듣기 줄 · 고른 블록 도구 · 작은 블록함 */
const OTHERS = 66 + 66 + 92 + 220;
const leave = () => (router.canGoBack() ? router.back() : router.replace('/library'));

/** 조합 만들기: 나무판에 블록을 끼우고(첫째 줄) 그 위에 얹음(둘째 줄) → 얼마나 들을까요 → 저장. id가 "new"면 새로 만들기 */
export default function EditorScreen() {
  const { t } = useTranslation();
  // start=17,19,20: 홈의 트리거 고르기에서 넘어오면 그 블록들로 첫째 줄을 채워 시작
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  const playlistId = id && id !== 'new' ? Number(id) : null;
  const status = useAuth((s) => s.status);
  const queryClient = useQueryClient();
  const editor = useEditor();
  const dragging = useDrag((s) => s.source !== null);
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [naming, setNaming] = useState(false);
  const mixPreview = useMixPreview();
  const player = usePlayer();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const u = snapUnit(Math.max(25, Math.min(width / 11.6, 44, (height - insets.top - OTHERS) / BOARD_HEIGHT)));
  // 블록함을 키우면 나무판이 보이도록 맨 위로
  useEffect(() => {
    board.revealBoard = () => scrollRef.current?.scrollTo({ y: 0, animated: true });
    return () => { board.revealBoard = () => {}; };
  }, []);

  const detail = useQuery({
    queryKey: ['playlist', playlistId],
    queryFn: () => playlistApi.get(playlistId!),
    enabled: playlistId !== null && status === 'signedIn',
  });

  // 저장 안 한 것이 있으면 나갔다 와도 이어서, 다 저장했으면 다음에 열 때 새로 (예전에는 저장한 조합이 "새 조합"에 그대로 남아 있었음)
  useEffect(() => () => { if (!useEditor.getState().isModified) useEditor.setState({ sessionKey: null }); }, []);

  // 처음 열 때 한 번만 불러옴 (편집 중인 내용을 덮어쓰지 않도록). 기억해 둔 것이 오래됐으면 새로 받을 때까지 기다림:
  // 앱은 며칠씩 켜져 있어서, 옛 내용으로 열면 그사이 웹사이트에서 고친 것을 저장할 때 덮어씀
  const sessionKey = editor.sessionKey;
  const routeKey = playlistId === null ? (start ? `new:${start}` : 'new') : String(playlistId);
  useEffect(() => {
    if (sessionKey === routeKey || status !== 'signedIn') return;
    if (playlistId === null) {
      useEditor.getState().initNew();
      if (!start) return;
      useEditor.setState({ sessionKey: routeKey });
      queryClient.fetchQuery({ queryKey: ['library'], queryFn: libraryApi.mine })
        .then((library) => {
          for (const blockId of start.split(',').map(Number)) {
            const block = library.find((b) => b.id === blockId);
            if (block) useEditor.getState().addMain(editorBlockOf(block));
          }
        })
        .catch(() => notify(i18n.t('editorScreen.libraryFailed')));
    } else if (detail.data && !detail.isFetching) useEditor.getState().load(detail.data);
  }, [sessionKey, routeKey, playlistId, detail.data, detail.isFetching, start, status, queryClient]);

  const save = useMutation({
    mutationFn: () => {
      const request = toSaveRequest(useEditor.getState());
      return playlistId ? playlistApi.update(playlistId, request) : playlistApi.create(request);
    },
    onSuccess: async (saved) => {
      useEditor.getState().markSaved(saved.id);
      queryClient.setQueryData(['playlist', saved.id], saved);
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      // 저장하면 완성본도 바로 만들기 시작 → 플레이어에서 다 되면 자동 재생
      const render = await playlistApi.requestRender(saved.id).catch(() => null);
      if (render) queryClient.setQueryData(['render', saved.id], render);
      router.replace({ pathname: '/player/[id]', params: { id: String(saved.id), autoplay: '1' } });
    },
    onError: (e) => notify(t('editorScreen.saveFailed'), (e as Error).message),
  });

  const handleSave = () => {
    mixPreview.stop();
    const state = useEditor.getState();
    if (!state.title.trim()) state.setTitle(autoTitle(state));
    if (state.main.items.length === 0) return notify(t('editorScreen.needBlock'));
    if (cycleLength(state) > MAX_TOTAL_SECONDS) return notify(t('editorScreen.tooLong'));
    const notOwned = [...state.main.items, ...state.mix.items].some((i) => !i.block.owned);
    if (notOwned) return notify(t('editorScreen.notOwned'), t('editorScreen.notOwnedBody'));
    save.mutate();
  };

  const handleDelete = async () => {
    if (!playlistId || !(await confirm(t('editorScreen.deleteTitle'), t('editorScreen.deleteBody'), t('editorScreen.delete'), true))) return;
    try {
      await playlistApi.remove(playlistId);
    } catch (e) {
      notify(t('editorScreen.deleteFailed'), (e as Error).message);
      return;
    }
    // 지운 조합은 듣던 것도, 휴대폰에 저장해 둔 것도 정리
    if (player.nowPlaying?.playlistId === playlistId) player.stop();
    if (canDownload) await removeTrack(playlistId).catch(() => undefined);
    queryClient.invalidateQueries({ queryKey: ['playlists'] });
    useEditor.setState({ isModified: false });
    router.dismissTo('/library'); // 플레이어에서 들어왔으면 지운 조합 화면으로 돌아가지 않게
  };

  if (status !== 'signedIn' || sessionKey !== routeKey) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 6 }]}>
        <View style={styles.top}><IconButton icon="chevron-back" label={t('common.back')} onPress={leave} /></View>
        {status !== 'signedIn' ? <LoginNeeded />
          : detail.isError ? <EmptyState title={t('editorScreen.loadFailed')} message={(detail.error as Error).message} style={{ marginHorizontal: space.page }} />
            : <BlockLoader style={{ marginTop: 60 }} label={t('editorScreen.loading')} />}
      </View>
    );
  }

  /** 전체 듣기 시작 위치: 고른 블록이 있으면 거기서부터 */
  const startFrom = () => {
    const state = useEditor.getState();
    const sel = state.selected;
    if (!sel) return 0;
    if (sel.row === 'mix') return state.mix.items.find((i) => i.key === sel.key)?.start ?? 0;
    return mainLayout(state.main.items).find((l) => l.key === sel.key)?.start ?? 0;
  };

  const cycle = cycleLength(editor);
  const count = editor.main.items.length + editor.mix.items.length;
  const minutes = editor.listenMinutes;
  const time = listenOptionLabel(minutes);
  const listen = minutes === 0 ? t('editorScreen.once') : cycle >= minutes * 60 ? t('player.fadesIn', { time }) : t('editorScreen.listen', { time });

  return (
    <View ref={rootRef} style={styles.screen} collapsable={false} onLayout={() => rootRef.current?.measureInWindow((x, y) => setOrigin({ x, y }))}>
      <View style={[styles.top, { paddingTop: insets.top + 6 }]}>
        <IconButton icon="chevron-back" label={t('common.back')} onPress={leave} />
        <View style={[styles.name, naming && styles.naming]}>
          <TextInput maxFontSizeMultiplier={1.35} style={styles.nameInput} value={editor.title} onChangeText={editor.setTitle} onFocus={() => setNaming(true)} onBlur={() => setNaming(false)}
            placeholder={playlistId ? t('editorScreen.nameA11y') : t('editorScreen.namePh')} placeholderTextColor={colors.faint} maxLength={100} returnKeyType="done"
            accessibilityLabel={t('editorScreen.nameA11y')} testID="title-input" />
        </View>
        <Button title={t('editorScreen.save')} onPress={handleSave} loading={save.isPending} compact testID="save" />
      </View>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" scrollEnabled={!dragging} showsVerticalScrollIndicator={false}>
        <Board u={u} width={width} />
        <View style={styles.play}>
          <View style={{ flex: 1 }}>
            <Text style={styles.loop}>{count ? t('editorScreen.loop', { length: formatLength(cycle) }) : t('editorScreen.emptyLoop')}</Text>
            <Text style={styles.meta} testID="editor-meta">{count ? `${t('editorScreen.blocks', { count })}, ${listen}` : t('editorScreen.emptyMeta')}</Text>
          </View>
          <PlayButton playing={mixPreview.playing} disabled={!count} size={54} label={mixPreview.playing ? t('board.stop') : t('board.playAll')}
            onPress={() => mixPreview.toggle(startFrom())} testID="play-all" />
        </View>
        <ActionPanel />
        <LayerVolume />
        <View style={styles.settings}><ListenRow /></View>
        {/* 담아 온 조합은 공개할 수 없음 (원래 조합을 공유) */}
        {(!editor.isCopy || editor.isPublic) && (
          <SettingRow title={t('editorScreen.public')} hint={t('editorScreen.publicHint')} style={styles.publicRow}>
            <Toggle value={editor.isPublic} onChange={editor.setIsPublic} label={t('editorScreen.public')} testID="toggle-public" />
          </SettingRow>
        )}
        {playlistId !== null && <TextButton title={t('editorScreen.deleteThis')} color={colors.muted} onPress={() => void handleDelete()} style={styles.remove} />}
        <View style={{ height: 24 }} />
      </ScrollView>
      <BlockBox />
      <DragGhost origin={origin} u={u} />
      {/* 편집기를 처음 열면 한 번: 끌어서 쌓는 법 */}
      <EditorGuide />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 10, paddingRight: space.page, paddingBottom: 6 },
  name: { flex: 1, borderBottomWidth: 1, borderBottomColor: colors.hair, marginRight: 8 },
  naming: { borderBottomColor: colors.litLineStrong },
  nameInput: { color: colors.text, fontFamily: fonts.display, fontSize: 23, letterSpacing: -0.6, minHeight: 46, paddingVertical: 6, paddingHorizontal: 0 },
  play: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: space.page, minHeight: 66 },
  loop: { color: colors.text, fontSize: 17, lineHeight: 24 },
  meta: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  settings: { marginTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  publicRow: { marginHorizontal: space.page, marginTop: 6 },
  remove: { marginLeft: space.page, marginTop: 4 },
});
