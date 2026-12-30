import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { IoPause, IoPlay } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { catalogApi, errorMessage, libraryApi, playlistApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import useLangChange from '../locales/useLangChange';
import BetaLoginButton from '../components/common/BetaLoginButton';
import Dialog from '../components/common/Dialog';
import ListenTime from '../components/common/ListenTime';
import { firstEditorGuide, useFirstRunGuide } from '../components/guide/GuideModal';
import Board from '../components/editor/Board';
import BlockShelf, { DragGhost } from '../components/editor/BlockShelf';
import BlockSound from '../components/editor/BlockSound';
import { useMixPreview, usePreviewClock } from '../components/editor/useMixPreview';
import { autoTitle, cycleLength, LISTEN_OPTIONS, listenOptionLabel, mainLayout, MAX_TOTAL_SECONDS, toSaveRequest } from '../lib/editorLogic';
import { formatLength } from '../lib/blocks';
import { dropFromPlayer } from '../store/playerStore';
import useAuthStore from '../store/authStore';
import useEditorStore from '../store/editorStore';

const TIMES = LISTEN_OPTIONS.map((o) => o.minutes);

/** 블록함에 보일 블록: 담은 블록, 로그인 전이면 요즘 인기 무료 블록 */
const loadBlocks = (mine) => (mine ? libraryApi.mine()
  : catalogApi.blocks({ free: true, sort: 'popular', size: 24 }).then((r) => r.content.map((b) => ({ ...b, owned: true }))));

/**
 * 조합 만들기 (웹): 나무판에 블록을 끼우고(첫째 줄) 그 위에 얹음(둘째 줄) → 얼마나 들을까요 → 저장하면 완성본을 만들고 듣기 화면으로.
 * 로그인 전에도 무료 블록으로 쌓아 볼 수 있고, 저장할 때 로그인하면 쌓은 그대로 이어서 저장
 */
function CreatePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const editor = useEditorStore();
  const [ready, setReady] = useState(false);
  const [library, setLibrary] = useState(null);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const askingNow = useRef(false);
  const saveNow = useRef(null);
  const preview = useMixPreview();
  const playing = usePreviewClock((s) => s.lit !== null);
  // 처음 열면 한 번: 쓰는 법 안내 (화면이 다 뜬 뒤에)
  useFirstRunGuide(firstEditorGuide(), ready);

  const ask = (open) => { askingNow.current = open; setAsking(open); };

  // 처음 열 때 한 번: 새로 만들기 또는 저장된 조합 불러오기. 로그인 전에 쌓던 것은 로그인한 뒤에도 그대로 두고 그 블록을 내 블록함에 담음
  useEffect(() => {
    if (id && !isAuthenticated) return undefined;
    let alive = true;
    const store = useEditorStore.getState();
    const kept = !id && store.guest && store.main.items.length + store.mix.items.length > 0;
    const open = async () => {
      if (id) {
        setReady(false);
        store.load(await playlistApi.get(id));
      } else if (!kept) store.initNew(!isAuthenticated);
      else if (isAuthenticated) {
        const used = new Set([...store.main.items, ...store.mix.items].map((i) => i.block.id));
        await Promise.all([...used].map((blockId) => libraryApi.add(blockId).catch(() => null)));
      }
      const blocks = await loadBlocks(isAuthenticated).catch(() => []);
      if (!alive) return;
      setLibrary(blocks);
      if (kept && isAuthenticated) {
        store.claim(new Set(blocks.map((b) => b.id)));
        if (askingNow.current) { ask(false); saveNow.current?.(); }
      }
    };
    if (!id) setReady(true);
    open().then(() => { if (alive) setReady(true); }).catch((e) => { if (alive) { toast.error(errorMessage(e)); navigate('/me/combos'); } });
    return () => { alive = false; };
  }, [id, isAuthenticated, navigate]);

  // 언어를 바꾸면 블록함 이름만 새 언어로 (쌓던 블록·이름은 그대로)
  useLangChange(() => { loadBlocks(isAuthenticated).then(setLibrary).catch(() => {}); });

  // 저장하지 않고 나가면 물어봄 + 선택한 블록은 Delete 키로 빼기
  useEffect(() => {
    const onUnload = (e) => { if (useEditorStore.getState().isModified) { e.preventDefault(); e.returnValue = ''; } };
    const onKey = (e) => {
      const s = useEditorStore.getState();
      if (!s.selected || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); s.remove(s.selected.key); }
      if (e.key === 'Escape') s.select(null);
    };
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('beforeunload', onUnload); window.removeEventListener('keydown', onKey); };
  }, []);

  if (id && !isAuthenticated) return <Navigate to="/login" state={{ from: `/create/${id}` }} replace />;
  if (!ready) return <BlockLoader className="pt-24" label={t('create.loading')} />;

  const cycle = cycleLength(editor);
  const blockCount = editor.main.items.length + editor.mix.items.length;
  const selectedItem = editor.selected
    && (editor.selected.row === 'main' ? editor.main.items : editor.mix.items).find((i) => i.key === editor.selected.key);

  // 고른 블록이 있으면 거기부터 듣기
  const startFrom = () => {
    const sel = editor.selected;
    if (!sel) return 0;
    if (sel.row === 'mix') return editor.mix.items.find((i) => i.key === sel.key)?.start ?? 0;
    return mainLayout(editor.main.items).find((l) => l.key === sel.key)?.start ?? 0;
  };

  const save = async () => {
    preview.stop();
    const s = useEditorStore.getState();
    if (s.main.items.length === 0) return toast.info(t('create.needBlock'));
    if (cycleLength(s) > MAX_TOTAL_SECONDS) return toast.info(t('create.tooLong'));
    if (!useAuthStore.getState().isAuthenticated) return ask(true);
    if ([...s.main.items, ...s.mix.items].some((i) => !i.block.owned)) return toast.info(t('create.notOwned'));
    if (!s.title.trim()) s.setTitle(autoTitle(s));
    setSaving(true);
    try {
      const request = toSaveRequest(useEditorStore.getState());
      const saved = s.playlistId ? await playlistApi.update(s.playlistId, request) : await playlistApi.create(request);
      useEditorStore.getState().markSaved(saved.id);
      const render = await playlistApi.requestRender(saved.id).catch(() => null);
      if (s.playlistId) dropFromPlayer(saved.id, render?.fileUrl); // 고친 조합을 듣던 중이면 옛 소리는 내림
      toast.success(t('create.saved'));
      navigate(`/listen/${saved.id}`);
    } catch (e) {
      toast.error(errorMessage(e, t('create.saveFailed')));
    } finally {
      setSaving(false);
    }
    return undefined;
  };
  saveNow.current = save;

  return (
    <div className="pt-4 sm:pt-8">
      <h1 className="sr-only">{t('nav.create')}</h1>
      {/* 이름 · 공개 · 저장 */}
      <div className="page flex flex-wrap items-end gap-x-5 gap-y-2 sm:gap-x-8">
        <div className="min-w-0 flex-1 basis-44">
          <div className="line-input">
            <input className="w-full" value={editor.title} onChange={(e) => editor.setTitle(e.target.value)}
              placeholder={editor.playlistId ? t('create.namePh') : t('create.newPh')} maxLength={100} aria-label={t('create.namePh')} data-testid="title-input" />
          </div>
        </div>
        {/* 담아 온 조합은 공개할 수 없음 (원래 조합을 공유) */}
        {isAuthenticated && (!editor.isCopy || editor.isPublic) && (
          <button type="button" role="switch" aria-checked={editor.isPublic} onClick={() => editor.setIsPublic(!editor.isPublic)} title={t('create.publicHint')}
            className="order-last flex min-h-[48px] items-center gap-3 text-[15px] text-muted hover:text-ink sm:order-none">
            <span className={`switch ${editor.isPublic ? 'switch-on' : ''}`} aria-hidden="true" />
            {t('create.public')}<span className="text-faint sm:hidden">{t('create.publicHint')}</span>
          </button>
        )}
        <button type="button" className="btn-main px-7" onClick={save} disabled={saving} data-testid="save">{saving ? t('create.saving') : t('create.save')}</button>
      </div>

      <Board />

      <div className="page flex flex-col">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" className="play play-sm" disabled={blockCount === 0} onClick={() => (playing ? preview.stop() : preview.start(startFrom()))}
            aria-label={playing ? t('board.stop') : t('board.playAll')} data-testid="play-all">{playing ? <IoPause size={21} /> : <IoPlay size={21} className="ml-0.5" />}</button>
          <div className="min-w-0">
            <p className="text-ink">{playing ? t('board.playing') : blockCount ? t('board.playAll') : t('create.emptyTitle')}</p>
            <p className="text-[15px] text-muted" data-testid="editor-meta">
              {blockCount ? [t('common.loop', { length: formatLength(cycle) }), t('common.blocks', { count: blockCount }),
                editor.listenMinutes > 0 ? t('common.repeat', { time: listenOptionLabel(editor.listenMinutes) }) : null].filter(Boolean).join(' · ') : t('create.emptyMeta')}
            </p>
          </div>
          <ListenTime value={editor.listenMinutes} onChange={editor.setListenMinutes} times={TIMES} className="hidden lg:ml-auto lg:flex" />
        </div>

        {/* 고른 블록: 복제·빼기 · 들리는 곳·크기 */}
        <div className="mt-3 min-h-[56px] pb-5">
          {selectedItem ? (
            <div className="fade-in" data-testid="action-bar">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                <p className="min-w-0 max-w-full truncate"><span className="font-medium">{selectedItem.block.title}</span> <span className="text-muted">{formatLength(selectedItem.block.duration)}</span></p>
                <button type="button" className="btn-text" onClick={() => editor.duplicate(selectedItem.key)} data-testid="dup"><span>{t('create.dup')}</span></button>
                <button type="button" className="btn-text" onClick={() => editor.remove(selectedItem.key)} data-testid="remove"><span>{t('create.remove')}</span></button>
                {editor.selected.row === 'mix' && (
                  <>
                    <button type="button" className="btn-text" onClick={() => editor.nudge(selectedItem.key, -10)}><span>{t('create.back10')}</span></button>
                    <button type="button" className="btn-text" onClick={() => editor.nudge(selectedItem.key, 10)}><span>{t('create.fwd10')}</span></button>
                  </>
                )}
              </div>
              <BlockSound item={selectedItem} onChange={(sound) => editor.setSound(selectedItem.key, sound)} />
            </div>
          ) : <p className="max-w-[46em] pt-2 text-[15px] text-muted">{t('create.hint')}</p>}
        </div>
        {editor.mix.items.length > 0 && (
          <label className="mb-5 flex max-w-md items-center gap-x-4 text-[15px] text-muted">
            <span className="shrink-0">{t('create.layerVolume')}</span>
            <input type="range" min={0} max={100} value={Math.round(editor.mix.volume * 100)} className="seek min-w-0 flex-1" style={{ '--p': `${Math.round(editor.mix.volume * 100)}%` }}
              onChange={(e) => editor.setMixVolume(Number(e.target.value) / 100)} />
            <span className="w-10 shrink-0 tabular-nums text-faint">{Math.round(editor.mix.volume * 100)}%</span>
          </label>
        )}

        <BlockShelf library={library} guest={!isAuthenticated} />
        {/* 휴대폰: 블록을 다 쌓은 다음 고르게 아래에 */}
        <ListenTime value={editor.listenMinutes} onChange={editor.setListenMinutes} times={TIMES} className="mt-8 lg:hidden" />
      </div>
      <DragGhost />
      {asking && <SaveLogin onClose={() => ask(false)} />}
    </div>
  );
}

/** 로그인 전에 저장을 누르면: 로그인하면 쌓은 그대로 이어서 저장 */
function SaveLogin({ onClose }) {
  const { t } = useTranslation();
  return (
    <Dialog onClose={onClose} title={t('create.loginTitle')} lead={t('create.loginBody')} testId="save-login">
      <BetaLoginButton className="mt-6" />
      <div className="mt-6 flex gap-8 border-t border-line pt-4">
        <Link to="/login" state={{ from: '/create' }} className="btn-text"><span>{t('create.login')}</span></Link>
        <Link to="/signup" state={{ from: '/create' }} className="btn-text"><span>{t('create.signup')}</span></Link>
      </div>
    </Dialog>
  );
}

export default CreatePage;
