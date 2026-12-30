import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { sellerApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import type { Block, BlockDesign, SoundRequest, TalkType, UploadDraft } from '@/api/types';
import { Text } from '@/components/AppText';
import { BlockLoader } from '@/components/BlockLoader';
import { BlockLabel, SingleShelf } from '@/components/BlockShelf';
import { Button, CheckRow, Chip, Field, IconButton, Label, LitDot, Segmented, TextButton, TextTabs } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { formatDuration } from '@/lib/format';
import { categoryLabel, talkLabel } from '@/lib/labels';
import { canTrim, clicksCut, initialRange, titleFromFile, trimParams, type TrimRange } from '@/lib/trim';
import i18n from '@/locales';
import { useAuth } from '@/store/auth';
import { colors, radius, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { EMPTY_ENGLISH, EnglishFields } from './EnglishFields';
import { FeelTagPicker, MAX_FEEL_TAGS, useFeelTags } from './FeelTags';
import { Trimmer } from './Trimmer';

export const PRICE_STEPS = [0, 10, 20, 30, 50, 100];
export const TALKS: TalkType[] = ['NONE', 'WHISPER', 'TALK'];
const KINDS = ['audio', 'video'] as const;
/** 서버가 받는 파일 종류 (안내 글이 뒤늦게 길어지며 아래 칸이 밀리지 않게, 답이 오기 전에도 같은 글) */
const SOUND_TYPES = ['aac', 'flac', 'm4a', 'mp3', 'ogg', 'opus', 'wav', 'webm'];
const VIDEO_TYPES = ['m4v', 'mov', 'mp4', 'webm'];

type PickedMedia = ImagePicker.ImagePickerAsset;
type Kind = (typeof KINDS)[number];
/** 고른 소리 파일이나 영상 (휴대폰은 uri, 웹 미리보기는 File) */
type Source = { uri: string; name: string; mimeType: string; size: number | null; webFile?: File | null };

/** 소리 파일·영상을 FormData에 */
function appendSource(form: FormData, field: string, src: Source) {
  if (Platform.OS === 'web' && src.webFile) form.append(field, src.webFile);
  else form.append(field, { uri: src.uri, name: src.name, type: src.mimeType } as unknown as Blob);
}

/** 사진을 FormData에 (웹 미리보기는 File, 휴대폰은 uri) */
function appendMedia(form: FormData, field: string, media: PickedMedia, fallbackName: string, fallbackType: string) {
  if (Platform.OS === 'web' && media.file) form.append(field, media.file);
  else form.append(field, { uri: media.uri, name: media.fileName ?? fallbackName, type: media.mimeType ?? fallbackType } as unknown as Blob);
}

/**
 * 블록 올리기: 파일(소리만 또는 영상 하나) → 쓸 부분 → 유리 안 사진 → 이름 · 트리거 · 말소리 · 느낌 · 녹음한 곳 · 한 줄 소개 · 가격 → 올리기
 * (웹 components/sell/UploadForm.jsx와 같은 순서). 선반에 상점에서 보일 블록이 그대로 놓이고, 꼭 필요한 칸을 채울 때마다 조금씩 불이 켜짐.
 * answering = 요청판의 요청에 답하기 (승인되면 '나도'를 누른 사람들에게 알림), groupId = 그 요청의 트리거 묶음
 */
export function UploadForm({ answering, onAnswerEnd, onUploaded, groupId, setGroupId }: {
  answering: SoundRequest | null; onAnswerEnd: () => void; onUploaded: () => void; groupId: number | null; setGroupId: (id: number | null) => void;
}) {
  const { t } = useTranslation();
  const user = useAuth((s) => s.user);
  const queryClient = useQueryClient();
  const policy = useQuery({ queryKey: ['upload-policy'], queryFn: sellerApi.policy, staleTime: 10 * 60_000 });
  const categories = useQuery(queries.categories);

  // 올릴 것: 소리만(audio) 또는 영상(video, 소리는 영상에서 · 고른 구간으로 소리·화면을 같이 잘라 싱크가 맞음)
  const [kind, setKind] = useState<Kind>('audio');
  const [file, setFile] = useState<Source | null>(null);
  // 구간 고르기: 파일을 고르면 먼저 올려서 파형을 받음 (그동안 이름·트리거를 적으면 돼요)
  const [draft, setDraft] = useState<UploadDraft | null>(null);
  const [draftPending, setDraftPending] = useState(false);
  const [range, setRange] = useState<TrimRange | null>(null);
  const draftToken = useRef(0);
  const [cover, setCover] = useState<PickedMedia | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [price, setPrice] = useState(0);
  const [talkType, setTalkType] = useState<TalkType>('NONE');
  const [tagIds, setTagIds] = useState<number[]>([]);
  const feelTags = useFeelTags();
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  const [english, setEnglish] = useState(EMPTY_ENGLISH);
  const [ownRecording, setOwnRecording] = useState(false);

  const maxPrice = policy.data?.maxPrice ?? 100;
  const maxFileMb = policy.data?.maxFileMb ?? 50;
  const maxVideoMb = policy.data?.maxVideoMb ?? 200;
  const maxImageMb = policy.data?.maxImageMb ?? 10;
  const minSeconds = policy.data?.minSeconds ?? 10;
  const maxSeconds = policy.data?.maxSeconds ?? 1200;
  const group = categories.data?.find((g) => g.id === groupId);
  const category = group?.children.find((c) => c.id === categoryId) ?? null;
  const isVideo = kind === 'video';
  const fileTypes = isVideo ? policy.data?.videoExtensions ?? VIDEO_TYPES : policy.data?.extensions ?? SOUND_TYPES;

  const clearFile = () => {
    draftToken.current += 1;
    setFile(null);
    setDraft(null);
    setRange(null);
    setDraftPending(false);
  };
  const switchKind = (k: Kind) => {
    if (k === kind) return;
    clearFile();
    setKind(k);
  };

  /** 소리는 파일 앱에서, 영상은 사진 앱(갤러리)에서 */
  const chooseSource = async (): Promise<Source | null> => {
    if (isVideo) {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], allowsEditing: false });
      const a = result.canceled ? null : result.assets[0];
      return a ? { uri: a.uri, name: a.fileName ?? 'video.mp4', mimeType: a.mimeType ?? 'video/mp4', size: a.fileSize ?? null, webFile: a.file } : null;
    }
    const result = await DocumentPicker.getDocumentAsync({ type: ['audio/*'], copyToCacheDirectory: true });
    const a = result.canceled ? null : result.assets[0];
    return a ? { uri: a.uri, name: a.name, mimeType: a.mimeType ?? 'audio/mpeg', size: a.size ?? null, webFile: a.file } : null;
  };

  const pick = async () => {
    const picked = await chooseSource();
    if (!picked) return;
    const limit = isVideo ? maxVideoMb : maxFileMb;
    if (picked.size && picked.size > limit * 1024 * 1024) {
      notify(t('upload.tooBig'), t(isVideo ? 'upload.videoMax' : 'upload.audioMax', { mb: limit }));
      return;
    }
    setFile(picked);
    if (!title.trim()) setTitle(titleFromFile(picked.name, 100));
    // 먼저 올려서 파형 받기. 실패하면 구간 고르기 없이 파일을 그대로 올림
    const token = ++draftToken.current;
    setDraft(null);
    setRange(null);
    setDraftPending(true);
    try {
      const form = new FormData();
      appendSource(form, 'file', picked);
      const d = await sellerApi.draft(form, kind);
      if (token !== draftToken.current) return;
      setDraft(d);
      setRange(initialRange(d.duration, maxSeconds, d.start, d.end));
    } catch (e) {
      if (token === draftToken.current) notify(t('upload.draftFailed'), `${(e as Error).message}\n${t('upload.draftFailedBody')}`);
    } finally {
      if (token === draftToken.current) setDraftPending(false);
    }
  };

  const pickCover = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [16, 9] });
    if (result.canceled || !result.assets[0]) return;
    const picked = result.assets[0];
    if (picked.fileSize && picked.fileSize > maxImageMb * 1024 * 1024) {
      notify(t('upload.tooBig'), t('upload.imageMax', { mb: maxImageMb }));
      return;
    }
    setCover(picked);
  };

  const reset = () => {
    clearFile();
    setCover(null);
    setTitle('');
    setGroupId(null);
    setCategoryId(null);
    setPrice(0);
    setTalkType('NONE');
    setTagIds([]);
    setPlace('');
    setNote('');
    setEnglish(EMPTY_ENGLISH);
    setOwnRecording(false);
  };

  const upload = useMutation({
    mutationFn: () => {
      const form = new FormData();
      // 먼저 올린 파일이 있으면 그걸 쓰고(다시 안 보냄), 고른 구간만
      if (draft) {
        form.append('draftId', draft.draftId);
        const trim = trimParams(range, draft.duration);
        if (trim) {
          form.append('trimStart', String(trim.trimStart));
          form.append('trimEnd', String(trim.trimEnd));
        }
      } else if (file) {
        appendSource(form, isVideo ? 'video' : 'file', file);
      }
      if (cover) appendMedia(form, 'cover', cover, 'cover.jpg', 'image/jpeg');
      form.append('title', title.trim());
      form.append('categoryId', String(categoryId));
      form.append('license', 'OWN');
      form.append('price', String(price));
      form.append('talkType', talkType);
      tagIds.forEach((id) => form.append('tagIds', String(id)));
      if (place.trim()) form.append('recordedPlace', place.trim());
      if (note.trim()) form.append('description', note.trim());
      Object.entries(english).forEach(([k, v]) => { if (v.trim()) form.append(k, v.trim()); });
      if (answering) form.append('requestId', String(answering.id));
      return sellerApi.upload(form);
    },
    onSuccess: () => {
      reset();
      onAnswerEnd();
      queryClient.invalidateQueries({ queryKey: ['my-uploads'] });
      queryClient.invalidateQueries({ queryKey: ['sound-requests'] });
      onUploaded();
      notify(t('upload.uploaded'), t('upload.uploadedBody'));
    },
    onError: (e) => notify(t('upload.uploadFailed'), (e as Error).message),
  });

  const tooShort = !!draft && !canTrim(draft.duration, minSeconds);
  const missing = !file ? t(isVideo ? 'upload.needVideo' : 'upload.needAudio') : draftPending ? t('upload.drafting')
    : tooShort ? t('upload.tooShort', { sec: minSeconds }) : !title.trim() ? t('upload.needTitle') : !categoryId ? t('upload.needTrigger')
    : !ownRecording ? t('upload.needOwn') : null;
  const filled = [file && !tooShort, title.trim(), categoryId, ownRecording].filter(Boolean).length;
  const sample = sampleBlock({
    title, note, price, talkType, place, nickname: user?.nickname ?? t('upload.me'),
    duration: range ? range.end - range.start : draft?.duration ?? 200, category: category ?? (group ? { ...group, groupCode: group.code, parentId: null, parentName: null } : null), groupName: group?.name ?? null,
    tags: feelTags.filter((tg) => tagIds.includes(tg.id)),
    design: { coverUrl: cover?.uri ?? null, stickers: [], pattern: 'dots', hasVideo: !!file && isVideo, videoUrl: null },
  });

  return (
    <View>
      {answering ? (
        <View style={[styles.pad, styles.answering]} testID="upload-answering">
          <LitDot style={{ marginTop: 8 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.answeringText}>{t('requests.answering', { text: answering.text })}</Text>
            <Text style={styles.hint}>{t('requests.answeringHint', { count: answering.votes })}</Text>
          </View>
          <IconButton icon="close" color={colors.muted} label={t('requests.answerCancel')} onPress={onAnswerEnd} testID="upload-answering-cancel" style={{ marginTop: -4 }} />
        </View>
      ) : null}

      {/* 파일 */}
      <Segmented style={styles.kinds} items={KINDS.map((k) => ({ key: k, label: t(k === 'video' ? 'upload.kindVideo' : 'upload.kindAudio'), testID: `upload-kind-${k}` }))} value={kind} onChange={switchKind} />
      <View style={styles.pad}>
        <Pressable accessibilityRole="button" accessibilityLabel={t(isVideo ? 'upload.pickVideo' : 'upload.pickAudio')} onPress={() => void pick()}
          style={({ pressed }) => [styles.drop, pressed && styles.dropOn]} testID="pick-file">
          <Text style={styles.dropTitle} numberOfLines={file ? 1 : 2}>{file ? file.name : t(isVideo ? 'upload.pickVideo' : 'upload.pickAudio')}</Text>
          <Text style={styles.dropHint}>
            {file ? [file.size ? `${(file.size / 1024 / 1024).toFixed(1)}MB` : null, draft ? formatDuration(draft.duration) : null, t('upload.change')].filter(Boolean).join(' · ')
              : t('upload.limits', { exts: fileTypes.join(', '), mb: isVideo ? maxVideoMb : maxFileMb })}
          </Text>
          {tooShort ? <Text style={[styles.dropHint, { color: colors.danger }]}>{t('upload.tooShort', { sec: minSeconds })}</Text> : null}
        </Pressable>
        {isVideo && !file ? <Text style={[styles.hint, { marginTop: 12 }]}>{t('upload.videoNote')}</Text> : null}

        {/* 구간 고르기: 길게 녹음했으면 쓸 부분만 (영상이면 화면도 같이) */}
        {file && draftPending ? <BlockLoader size="small" label={t('upload.waveMaking')} style={{ marginTop: 26 }} /> : null}
        {file && draft && range && canTrim(draft.duration, minSeconds) ? (
          <View style={{ marginTop: 26 }}>
            {draft.duration > maxSeconds ? <Text style={[styles.hint, { color: colors.warn, marginBottom: 12 }]}>{t('upload.overMax', { min: maxSeconds / 60 })}</Text> : null}
            <Trimmer uri={file.uri} duration={draft.duration} peaks={draft.peaks} range={range} onChange={setRange} min={minSeconds} max={maxSeconds} video={isVideo}
              clicksCut={clicksCut(draft.duration, draft.start, draft.end)} />
          </View>
        ) : null}

        {/* 유리 안에 들어갈 사진 */}
        <Label hint={t('upload.optional')} style={styles.label}>{t('upload.cover')}</Label>
        <View style={styles.cover}>
          {cover ? <Image source={{ uri: cover.uri }} style={styles.coverThumb} /> : null}
          <Button title={t(cover ? 'upload.changePhoto' : 'upload.pickPhoto')} variant="secondary" compact onPress={() => void pickCover()} testID="pick-cover" />
          {cover ? <TextButton title={t('upload.removePhoto')} onPress={() => setCover(null)} /> : null}
        </View>
        <Text style={[styles.hint, { marginTop: 10 }]}>{t('upload.coverHint')}</Text>

        <Label style={styles.label}>{t('upload.name')}</Label>
        <Field value={title} onChangeText={setTitle} maxLength={100} placeholder={t('upload.namePh')} accessibilityLabel={t('upload.name')} testID="upload-title" />

        <Label hint={t('upload.triggerHint')} style={styles.label}>{t('upload.trigger')}</Label>
        <View style={styles.chips}>
          {(categories.data ?? []).map((g) => (
            <Chip key={g.id} label={categoryLabel(g)} color={g.color} active={groupId === g.id} onPress={() => { setGroupId(g.id); setCategoryId(null); }} testID={`upload-group-${g.code}`} />
          ))}
        </View>
        {group ? (
          <TextTabs wrap edge={0} style={styles.subs} value={categoryId === null ? null : String(categoryId)} onChange={(id) => setCategoryId(Number(id))}
            items={group.children.map((c) => ({ key: String(c.id), label: categoryLabel(c), testID: `upload-sub-${c.code}` }))} />
        ) : null}

        <Label style={[styles.label, styles.tabLabel]}>{t('upload.talk')}</Label>
        <Segmented value={talkType} onChange={setTalkType} items={TALKS.map((k) => ({ key: k, label: talkLabel(k), testID: `upload-talk-${k}` }))} />

        <Label hint={t('feel.hint', { count: MAX_FEEL_TAGS })} style={styles.label}>{t('feel.label')}</Label>
        <FeelTagPicker value={tagIds} onChange={setTagIds} />

        <Label hint={t('upload.optional')} style={styles.label}>{t('upload.place')}</Label>
        <Field value={place} onChangeText={setPlace} maxLength={60} placeholder={t('upload.placePh')} accessibilityLabel={t('upload.place')} testID="upload-place" />
        <Text style={[styles.hint, { marginTop: 10 }]}>{t('upload.placeHint')}</Text>

        <Label hint={t('upload.optional')} style={styles.label}>{t('upload.note')}</Label>
        <Field value={note} onChangeText={setNote} maxLength={80} placeholder={t('upload.notePh')} accessibilityLabel={t('upload.note')} testID="upload-note" />

        <EnglishFields value={english} onChange={setEnglish} style={{ marginTop: 34 }} />

        <Label hint={t('upload.priceMax', { max: maxPrice })} style={[styles.label, styles.tabLabel]}>{t('upload.price')}</Label>
        <TextTabs wrap edge={0} value={String(price)} onChange={(p) => setPrice(Number(p))}
          items={PRICE_STEPS.filter((p) => p <= maxPrice).map((p) => ({ key: String(p), label: p === 0 ? t('common.free') : t('common.coins', { count: p }), testID: `upload-price-${p}` }))} />
        <Text style={styles.hint}>{t('upload.priceHint')}</Text>

        <Label style={[styles.label, { marginBottom: 0 }]}>{t('upload.preview')}</Label>
      </View>

      {/* 상점에서 보일 모습: 채울 때마다 조금씩 불이 켜짐 */}
      <SingleShelf block={sample} on={0.16 + 0.2 * filled}><BlockLabel block={sample} sample full /></SingleShelf>

      <View style={[styles.pad, { marginTop: 30 }]}>
        <CheckRow label={t('upload.own')} hint={t('upload.ownRest')} checked={ownRecording} onChange={setOwnRecording} testID="own-recording" />
        <Button title={missing ?? t('upload.submit')} onPress={() => upload.mutate()} disabled={!!missing} loading={upload.isPending} style={{ marginTop: 20 }} testID="upload-submit" />
        <Text style={[styles.hint, { marginTop: 12 }]}>{t('upload.submitHint')}</Text>
      </View>
    </View>
  );
}

/** 올리기 전 미리보기용 블록 (아직 서버에 없음) */
function sampleBlock(f: {
  title: string; note: string; price: number; talkType: TalkType; place: string; nickname: string; duration: number;
  category: Block['category']; groupName: string | null; design: BlockDesign; tags: Block['tags'];
}): Block {
  return {
    id: -1, title: f.title.trim() || i18n.t('upload.untitled'), description: f.note.trim() || null, fileUrl: null, previewUrl: null,
    price: f.price, owned: false, wished: false, duration: Math.round(f.duration), talkType: f.talkType, recordedPlace: f.place.trim() || null, design: f.design,
    license: 'OWN', attribution: null, status: 'PENDING',
    category: f.category ? { ...f.category, parentName: f.groupName } : null,
    tags: f.tags, uploader: { id: 0, nickname: f.nickname }, playCount: 0, recentPlays: null,
  };
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.page },
  kinds: { marginHorizontal: space.page, marginBottom: 14 },
  answering: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  answeringText: { color: colors.text, fontSize: 16, lineHeight: 23, fontWeight: '500' },
  hint: { color: colors.faint, fontSize: 14, lineHeight: 21 },
  drop: {
    alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 116, marginTop: 8, paddingHorizontal: 18, paddingVertical: 22, borderRadius: radius.md,
    borderWidth: 1, borderStyle: 'dashed', borderColor: colors.hairStrong, backgroundColor: colors.wash,
  },
  dropOn: { borderColor: colors.litLineStrong, backgroundColor: colors.primarySoft },
  dropTitle: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '500', maxWidth: '100%' },
  dropHint: { color: colors.faint, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  label: { marginTop: 34 },
  // 아래가 글자 탭이면 탭의 위 여백만큼 가깝게
  tabLabel: { marginBottom: 0 },
  cover: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  coverThumb: { width: 104, height: 58, borderRadius: 7 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  subs: { marginTop: 14, paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.border },
});
