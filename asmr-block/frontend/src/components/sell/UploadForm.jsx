import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IoCloseOutline } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { catalogApi, errorMessage, requestApi, sellerApi } from '../../api/api';
import useLangChange from '../../locales/useLangChange';
import { categoryLabel, formatDuration, talkLabel, TALK_TYPES } from '../../lib/blocks';
import { canTrim, clicksCut, initialRange, titleFromFile, trimParams } from '../../lib/trim';
import useAuthStore from '../../store/authStore';
import ShelfBlock, { shelfStuds } from '../block/ShelfBlock';
import { FeelTagPicker, MAX_FEEL_TAGS, useFeelTags } from '../common/FeelTags';
import TriggerChip from '../common/TriggerChip';
import { EnglishFields } from './EditUpload';
import Trimmer from './Trimmer';

export const PRICE_STEPS = [0, 10, 20, 30, 50, 100];
const NO_EN = { titleEn: '', recordedPlaceEn: '', descriptionEn: '' };

/** 파일의 길이(초)를 브라우저에서 읽어 봄 (미리보기 블록 길이 · 길이 확인용). 영상도 같은 방법 */
function readDuration(url, isVideo = false) {
  return new Promise((resolve) => {
    const a = isVideo ? document.createElement('video') : new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? a.duration : null);
    a.onerror = () => resolve(null);
    a.src = url;
  });
}

/**
 * 블록 올리기: 파일(소리만 또는 영상 하나) → 쓸 부분 → 겉면 사진 → 이름 · 트리거 · 말소리 · 느낌 · 녹음한 곳 · 한 줄 소개 · 가격.
 * 오른쪽 선반에 상점에서 보일 블록이 그대로 놓이고, 꼭 필요한 칸을 채울 때마다 조금씩 불이 켜짐
 */
function UploadForm({ policy, onUploaded }) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const [params, setParams] = useSearchParams();
  const requestParam = Number(params.get('request')) || null;
  // 요청판의 요청에 답해서 올리기 (?request=12): 승인되면 "나도"를 누른 사람들에게 알림
  const [answering, setAnswering] = useState(null);
  const [groups, setGroups] = useState([]);

  // 올릴 것: 소리만(audio) 또는 영상(video). 영상이면 소리는 영상에서 뽑고, 고른 구간으로 소리·화면을 같이 잘라 싱크가 맞음
  const [kind, setKind] = useState('audio');
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState(null);
  const [duration, setDuration] = useState(null);
  // 구간 고르기: 파일을 고르면 먼저 올려서 파형을 받음 (draft = { draftId, duration, peaks })
  const [draft, setDraft] = useState(null);
  const [draftProgress, setDraftProgress] = useState(null);
  const [range, setRange] = useState(null);
  const pickToken = useRef(0);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);
  const [cover, setCover] = useState(null);
  const [coverUrl, setCoverUrl] = useState(null);
  const coverInputRef = useRef(null);

  const [title, setTitle] = useState('');
  const [groupId, setGroupId] = useState(null);
  const [categoryId, setCategoryId] = useState(null);
  const [talkType, setTalkType] = useState('NONE');
  const [tagIds, setTagIds] = useState([]);
  const feelTags = useFeelTags();
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  // 영어로도 적기 (선택): 영어 화면에 보이는 제목·녹음한 곳·한 줄 소개
  const [en, setEn] = useState(NO_EN);
  const [price, setPrice] = useState(0);
  const [agree, setAgree] = useState(false);
  const [progress, setProgress] = useState(null);

  const maxPrice = policy?.maxPrice ?? 100;
  const maxFileMb = policy?.maxFileMb ?? 50;
  const maxVideoMb = policy?.maxVideoMb ?? 200;
  const maxImageMb = policy?.maxImageMb ?? 10;
  const minSeconds = policy?.minSeconds ?? 10;
  const maxSeconds = policy?.maxSeconds ?? 1200;

  useEffect(() => { catalogApi.categories().then(setGroups).catch(() => setGroups([])); }, []);
  // 언어를 바꾸면 트리거 이름만 새 언어로 (고른 파일·적은 글은 그대로)
  useLangChange(() => { catalogApi.categories().then(setGroups).catch(() => {}); });
  useEffect(() => {
    if (!requestParam) { setAnswering(null); return; }
    requestApi.get(requestParam).then((r) => {
      setAnswering(r);
      setTimeout(() => document.getElementById('sell-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    }).catch(() => setAnswering(null));
  }, [requestParam]);
  const stopAnswering = () => { setAnswering(null); setParams({}, { replace: true }); };
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);
  useEffect(() => () => { if (coverUrl) URL.revokeObjectURL(coverUrl); }, [coverUrl]);

  const pickCover = (f) => {
    if (!f) return undefined;
    if (f.size > maxImageMb * 1024 * 1024) return toast.error(t('sell.imageTooBig', { mb: maxImageMb }));
    setCover(f);
    setCoverUrl(URL.createObjectURL(f));
    return undefined;
  };

  /** 끌어 온 파일이 영상인지 소리인지 (webm처럼 둘 다 되는 형식은 지금 고른 쪽) */
  const kindOf = (f) => {
    if (f.type?.startsWith('video/')) return 'video';
    if (f.type?.startsWith('audio/')) return 'audio';
    const ext = f.name.split('.').pop()?.toLowerCase();
    const isVideo = policy?.videoExtensions?.includes(ext);
    const isAudio = policy?.extensions?.includes(ext);
    return isVideo && !isAudio ? 'video' : isAudio && !isVideo ? 'audio' : kind;
  };
  const clearFile = () => {
    pickToken.current += 1;
    setFile(null); setFileUrl(null); setDuration(null); setDraft(null); setRange(null); setDraftProgress(null);
  };
  const switchKind = (k) => {
    if (k === kind) return;
    clearFile();
    setKind(k);
  };

  const pick = async (f) => {
    if (!f) return undefined;
    const k = kindOf(f);
    const limit = k === 'video' ? maxVideoMb : maxFileMb;
    if (f.size > limit * 1024 * 1024) return toast.error(t(k === 'video' ? 'sell.videoTooBig' : 'sell.audioTooBig', { mb: limit }));
    const url = URL.createObjectURL(f);
    const token = ++pickToken.current;
    setKind(k);
    setFile(f);
    setFileUrl(url);
    setDraft(null);
    setRange(null);
    setDraftProgress(0);
    if (!title) setTitle(titleFromFile(f.name, 60));
    readDuration(url, k === 'video').then((d) => { if (token === pickToken.current) setDuration(d); });
    // 먼저 올려서 파형 받기 (그동안 이름·트리거를 적으면 돼요). 실패하면 구간 고르기 없이 파일을 그대로 올림
    try {
      const d = await sellerApi.draft(f, (p) => token === pickToken.current && setDraftProgress(p), k);
      if (token !== pickToken.current) return undefined;
      setDraft(d);
      setDuration(d.duration);
      setRange(initialRange(d.duration, maxSeconds, d.start, d.end));
    } catch (e) {
      if (token === pickToken.current) toast.error(errorMessage(e, t('sell.draftFailed')));
    } finally {
      if (token === pickToken.current) setDraftProgress(null);
    }
    return undefined;
  };

  const group = groups.find((g) => g.id === groupId);
  const category = group?.children?.find((c) => c.id === categoryId);
  // 블록 길이: 고른 구간 (파형을 못 만들었으면 파일 전체)
  const soundLength = file ? (range ? range.end - range.start : duration) : null;
  const lengthProblem = soundLength && policy
    ? (soundLength < policy.minSeconds ? t('sell.tooShort', { sec: Math.round(policy.minSeconds) }) : soundLength > policy.maxSeconds + 0.05 ? t('sell.tooLong', { min: policy.maxSeconds / 60 }) : null)
    : null;
  const missing = !file ? t(kind === 'video' ? 'sell.needVideo' : 'sell.needAudio')
    : draftProgress !== null ? t('sell.drafting', { p: draftProgress })
    : lengthProblem || (!title.trim() ? t('sell.needTitle')
    : !categoryId ? t('sell.needTrigger') : !agree ? t('sell.needAgree') : null);
  const filled = [file && !lengthProblem, title.trim(), categoryId, agree].filter(Boolean).length;

  // 상점에서 보일 모습 그대로
  const previewBlock = useMemo(() => ({
    id: -1, title: title.trim() || t('sell.previewTitle'), description: note, duration: soundLength || 200, price,
    talkType, recordedPlace: place.trim() || null, owned: true, fileUrl,
    tags: feelTags.filter((tg) => tagIds.includes(tg.id)),
    category: category ? { ...category, groupCode: group?.code, parentName: group?.name, color: group?.color } : group ? { ...group, groupCode: group.code, parentName: group.name } : null,
    uploader: { nickname: user?.nickname || t('sell.me') },
    design: { coverUrl, hasVideo: !!file && kind === 'video', videoUrl: null },
  }), [title, note, soundLength, price, talkType, tagIds, feelTags, place, category, group, user, fileUrl, coverUrl, file, kind, t]);

  const submit = async () => {
    if (missing) return;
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
      form.append(kind === 'video' ? 'video' : 'file', file);
    }
    if (cover) form.append('cover', cover);
    form.append('title', title.trim());
    form.append('categoryId', String(categoryId));
    form.append('license', 'OWN');
    form.append('price', String(price));
    form.append('talkType', talkType);
    tagIds.forEach((id) => form.append('tagIds', String(id)));
    if (place.trim()) form.append('recordedPlace', place.trim());
    if (note.trim()) form.append('description', note.trim());
    Object.entries(en).forEach(([k, v]) => { if (v.trim()) form.append(k, v.trim()); });
    if (answering) form.append('requestId', String(answering.id));
    setProgress(0);
    try {
      await sellerApi.upload(form, setProgress);
      toast.success(t('sell.uploaded'));
      clearFile(); setTitle(''); setPlace(''); setNote(''); setAgree(false); setEn(NO_EN);
      setCover(null); setCoverUrl(null);
      if (answering) stopAnswering();
      onUploaded();
    } catch (e) {
      toast.error(errorMessage(e, t('sell.uploadFailed')));
    } finally {
      setProgress(null);
    }
  };

  const accept = !policy ? (kind === 'video' ? 'video/*' : 'audio/*') : (kind === 'video' ? policy.videoExtensions : policy.extensions).map((x) => `.${x}`).join(',');

  return (
    <div className="grid gap-x-16 gap-y-9 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div id="sell-form" className="min-w-0 scroll-mt-24 space-y-9">
        {answering && (
          <div className="flex items-start gap-3 border-b border-line pb-5" data-testid="sell-answering">
            <span className="lit-dot mt-2.5" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{t('requests.answering', { text: answering.text })}</p>
              <p className="mt-0.5 text-[15px] text-muted">{t('requests.answeringHint', { count: answering.votes })}</p>
            </div>
            <button type="button" className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-ink" onClick={stopAnswering} aria-label={t('requests.answerCancel')}
              data-testid="sell-answering-cancel"><IoCloseOutline size={24} /></button>
          </div>
        )}

        {/* 파일 */}
        <div>
          <div className="tabs" role="radiogroup" aria-label={t('sell.whatLabel')}>
            {['audio', 'video'].map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => switchKind(k)} className={`tab ${kind === k ? 'tab-on' : ''}`} data-testid={`sell-kind-${k}`}>
                {t(k === 'video' ? 'sell.kindVideo' : 'sell.kindAudio')}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); pick(e.dataTransfer.files?.[0]); }}
            className={`drop-zone mt-3 ${dragOver ? 'drop-zone-on' : ''}`} data-testid="sell-drop">
            {file ? (
              <>
                <span className="max-w-full truncate font-medium">{file.name}</span>
                <span className="text-[15px] text-muted">{(file.size / 1024 / 1024).toFixed(1)}MB{duration ? ` · ${formatDuration(duration)}` : ''} · {t('sell.change')}</span>
                {lengthProblem && <span className="text-[15px] text-danger">{lengthProblem}</span>}
              </>
            ) : (
              <>
                <span className="font-medium">{t(kind === 'video' ? 'sell.dropVideo' : 'sell.dropAudio')}</span>
                <span className="max-w-[34em] text-[14px] leading-relaxed text-faint">
                  {!policy ? 'mp3, m4a, wav' : t('sell.dropHint', { exts: (kind === 'video' ? policy.videoExtensions : policy.extensions).join(', '), mb: kind === 'video' ? maxVideoMb : maxFileMb })}
                </span>
              </>
            )}
          </button>
          {kind === 'video' && !file && <p className="mt-3 text-[15px] text-muted">{t('sell.videoNote')}</p>}
          <input ref={inputRef} type="file" className="hidden" data-testid="sell-file" accept={accept}
            onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />

          {/* 구간 고르기: 길게 녹음했으면 쓸 부분만 (영상이면 화면도 같이) */}
          {file && draftProgress !== null && (
            <div className="mt-5 text-[15px] text-muted" data-testid="draft-progress">
              {t('sell.waveMaking')} {draftProgress < 100 ? `${draftProgress}%` : t('sell.almostDone')}
              <div className="bar mt-3"><div className="transition-all" style={{ width: `${draftProgress}%` }} /></div>
            </div>
          )}
          {file && draft && range && canTrim(draft.duration, minSeconds) && (
            <div className="mt-6">
              {draft.duration > maxSeconds && <p className="mb-3 text-[15px] text-warn">{t('sell.overMax', { min: maxSeconds / 60 })}</p>}
              <Trimmer src={fileUrl} duration={draft.duration} peaks={draft.peaks} range={range} onChange={setRange} min={minSeconds} max={maxSeconds} video={kind === 'video'}
                clicksCut={clicksCut(draft.duration, draft.start, draft.end)} />
            </div>
          )}
        </div>

        {/* 유리 안에 들어갈 사진 */}
        <Field label={t('sell.cover')} hint={t('sell.optional')}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {coverUrl && <img src={coverUrl} alt={t('sell.coverAlt')} className="h-16 w-28 rounded-[7px] object-cover" />}
            <button type="button" className="btn-line btn-sm" onClick={() => coverInputRef.current?.click()} data-testid="sell-cover-pick">{t(cover ? 'sell.changePhoto' : 'sell.pickPhoto')}</button>
            {cover && <button type="button" className="btn-text" onClick={() => { setCover(null); setCoverUrl(null); }}><span>{t('sell.remove')}</span></button>}
          </div>
          <p className="mt-3 text-[15px] text-muted">{t('sell.coverHint', { mb: maxImageMb })}</p>
          <input ref={coverInputRef} type="file" className="hidden" data-testid="sell-cover"
            accept={policy ? policy.imageExtensions.map((x) => `.${x}`).join(',') : 'image/*'} onChange={(e) => { pickCover(e.target.files?.[0]); e.target.value = ''; }} />
        </Field>

        <Field label={t('sell.name')} hint={t('sell.nameHint')} as="label">
          <input className="input" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={t('sell.namePh')} data-testid="sell-title" />
        </Field>

        <Field label={t('sell.trigger')} hint={t('sell.triggerHint')}>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <TriggerChip key={g.id} color={g.color} on={groupId === g.id} onClick={() => { setGroupId(g.id); setCategoryId(null); }} data-testid={`sell-group-${g.code}`}>{categoryLabel(g)}</TriggerChip>
            ))}
          </div>
          {group && (
            <div className="fade-in mt-4 flex flex-wrap gap-x-6 border-t border-line pt-2">
              {group.children.map((c) => (
                <button key={c.id} type="button" aria-pressed={categoryId === c.id} className="tab" onClick={() => setCategoryId(c.id)} data-testid={`sell-sub-${c.code}`}>{categoryLabel(c)}</button>
              ))}
            </div>
          )}
        </Field>

        <Field label={t('sell.talk')}>
          <div className="-mt-2 flex flex-wrap gap-x-4 sm:gap-x-7">
            {TALK_TYPES.map((k) => <button key={k} type="button" aria-pressed={talkType === k} className="tab" onClick={() => setTalkType(k)}>{talkLabel(k)}</button>)}
          </div>
        </Field>

        <Field label={t('feel.label')} hint={t('feel.hint', { count: MAX_FEEL_TAGS })}>
          <FeelTagPicker value={tagIds} onChange={setTagIds} />
        </Field>

        <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2">
          <Field label={t('sell.place')} hint={t('sell.optional')} as="label">
            <input className="input" value={place} maxLength={60} onChange={(e) => setPlace(e.target.value)} placeholder={t('sell.placePh')} />
          </Field>
          <Field label={t('sell.note')} hint={t('sell.optional')} as="label">
            <input className="input" value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder={t('sell.notePh')} />
          </Field>
        </div>
        <EnglishFields value={en} onChange={(k, v) => setEn((x) => ({ ...x, [k]: v }))} />

        <Field label={t('sell.price')} hint={t('sell.priceHint', { max: maxPrice })}>
          <div className="-mt-2 flex flex-wrap gap-x-4 sm:gap-x-7">
            {PRICE_STEPS.filter((p) => p <= maxPrice).map((p) => (
              <button key={p} type="button" aria-pressed={price === p} className="tab" onClick={() => setPrice(p)}>{p === 0 ? t('common.free') : t('common.coins', { count: p })}</button>
            ))}
          </div>
        </Field>
      </div>

      {/* 상점에서 보일 모습: 채울 때마다 조금씩 불이 켜짐 */}
      <div className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
        <p className="text-[15px] text-muted">{t('sell.previewLabel')}</p>
        <div className="shelf shelf-cut -mx-5 sm:mx-0" style={{ '--u': '48px' }}>
          <div className="shelf-line justify-center px-5">
            <ShelfBlock block={previewBlock} width={Math.max(220, shelfStuds(previewBlock, 6) * 48)} maxStuds={6} preview full light={0.16 + 0.2 * filled} />
          </div>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">{t('sell.previewNote')}</p>
      </div>

      <div className="border-t border-line pt-7">
        <label className="flex cursor-pointer items-start gap-3.5">
          <input type="checkbox" className="check mt-0.5" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-testid="sell-agree" />
          <span><span className="block">{t('sell.agreeStrong')}</span><span className="block text-[15px] text-muted">{t('sell.agreeRest')}</span></span>
        </label>
        <button type="button" className="btn-main mt-7 w-full sm:w-auto sm:min-w-[260px]" onClick={submit} disabled={!!missing || progress !== null} data-testid="sell-submit">
          {progress !== null ? t(progress < 100 ? 'sell.uploading' : 'sell.polishing', { p: progress }) : missing || t('sell.submit')}
        </button>
      </div>
    </div>
  );
}

/** 이름표 + 도움말 + 칸. 글 칸이면 as="label" (누르면 칸으로) */
function Field({ label, hint, children, as: Tag = 'div' }) {
  return (
    <Tag className="block">
      <span className="label">{label}{hint && <span className="ml-2.5 font-normal text-faint">{hint}</span>}</span>
      {children}
    </Tag>
  );
}

export default UploadForm;
