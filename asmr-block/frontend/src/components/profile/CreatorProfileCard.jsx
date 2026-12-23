import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import authApi from '../../api/authApi';
import { errorMessage } from '../../api/api';
import useAuthStore from '../../store/authStore';
import { BIO_MAX, linkSlots } from '../../lib/creatorLinks';
import { CreatorLinkIcon } from '../common/CreatorLinks';
import Setting from './Setting';

/**
 * 내 정보: 크리에이터 소개 꾸미기 (V28): 프로필 사진 · 한 줄 소개 · 링크 3개 → 크리에이터 페이지.
 * 앱 components/profile/CreatorProfileCard.tsx와 같음
 */
function CreatorProfileCard() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const [bio, setBio] = useState(user?.bio || '');
  const [links, setLinks] = useState(() => linkSlots(user?.links));
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef(null);

  const setUser = (next) => useAuthStore.setState({ user: next });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authApi.updateMe({ bio: bio.trim(), links: links.map((l) => l.trim()).filter(Boolean) });
      setUser(res.data);
      setBio(res.data.bio || '');
      setLinks(linkSlots(res.data.links));
      toast.success(t('cprofile.saved'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    try {
      const res = await authApi.uploadAvatar(file);
      setUser(res.data);
      toast.success(t('cprofile.photoDone'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    try {
      const res = await authApi.removeAvatar();
      setUser(res.data);
      toast.success(t('cprofile.photoRemoved'));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <Setting as="form" onSubmit={save} id="creator-profile" testId="creator-profile" title={t('cprofile.title')} hint={t('cprofile.hint')}>
      <div className="flex items-center gap-6">
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt={t('cprofile.avatarAlt', { nickname: user?.nickname })} width={76} height={76}
            className="h-[76px] w-[76px] shrink-0 rounded-full object-cover" data-testid="cprofile-avatar" />
        ) : (
          <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full font-display text-[30px] text-muted shadow-[inset_0_0_0_1px_rgba(245,240,231,.22)]" aria-hidden="true">{user?.nickname?.slice(0, 1)}</span>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <button type="button" className="btn-line btn-sm" onClick={() => fileRef.current?.click()} disabled={photoBusy} data-testid="cprofile-photo">{t('cprofile.changePhoto')}</button>
          {user?.avatarUrl && <button type="button" className="btn-text" onClick={removePhoto} disabled={photoBusy} data-testid="cprofile-photo-remove"><span>{t('cprofile.removePhoto')}</span></button>}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickPhoto} data-testid="cprofile-photo-input" />
        </div>
      </div>

      <label className="mt-8 block max-w-xl">
        <span className="label flex justify-between"><span>{t('cprofile.bio')}</span><span className="text-[14px] font-normal tabular-nums text-faint">{bio.length}/{BIO_MAX}</span></span>
        <input className="input" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={BIO_MAX}
          placeholder={t('cprofile.bioPlaceholder')} data-testid="cprofile-bio" />
      </label>

      <fieldset className="mt-8 max-w-xl">
        <legend className="label">{t('cprofile.links')}</legend>
        <div className="space-y-2.5">
          {links.map((value, i) => (
            <div key={i} className="relative">
              <CreatorLinkIcon url={value} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input className="input !pl-12" value={value} inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                onChange={(e) => setLinks((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={t('cprofile.linkPlaceholder')} aria-label={`${t('cprofile.links')} ${i + 1}`} data-testid={`cprofile-link-${i}`} />
            </div>
          ))}
        </div>
      </fieldset>

      <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2">
        <button type="submit" className="btn-main" disabled={saving} data-testid="cprofile-save">{t('cprofile.save')}</button>
        {user?.id && <Link to={`/creator/${user.id}`} className="btn-text"><span>{t('cprofile.view')}</span></Link>}
      </div>
    </Setting>
  );
}

export default CreatorProfileCard;
