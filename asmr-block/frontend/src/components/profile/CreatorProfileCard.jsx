import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { IoCamera, IoPersonCircle, IoTrashOutline } from 'react-icons/io5';
import authApi from '../../api/authApi';
import { errorMessage } from '../../api/api';
import useAuthStore from '../../store/authStore';
import { BIO_MAX, linkSlots } from '../../lib/creatorLinks';
import { CreatorLinkIcon } from '../common/CreatorLinks';

/**
 * 내 정보: 크리에이터 소개 꾸미기 (V28) — 프로필 사진 · 한 줄 소개 · 링크 3개 → 크리에이터 페이지.
 * 앱 components/profile/CreatorProfileCard.tsx와 같음
 */
function CreatorProfileCard({ className = '' }) {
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
    <form onSubmit={save} className={`card p-5 ${className}`} id="creator-profile" data-testid="creator-profile">
      <p className="font-extrabold">{t('cprofile.title')}</p>
      <p className="mt-1 text-sm text-muted">{t('cprofile.hint')}</p>

      <div className="mt-4 flex items-center gap-4">
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt={t('cprofile.avatarAlt', { nickname: user?.nickname })} width={64} height={64}
            className="h-16 w-16 shrink-0 rounded-full border-2 border-line object-cover" data-testid="cprofile-avatar" />
        ) : (
          <IoPersonCircle size={64} className="shrink-0 text-faint" aria-hidden="true" />
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-line btn-sm" onClick={() => fileRef.current?.click()} disabled={photoBusy} data-testid="cprofile-photo">
            <IoCamera /> {t('cprofile.changePhoto')}
          </button>
          {user?.avatarUrl && (
            <button type="button" className="btn-ghost btn-sm text-muted" onClick={removePhoto} disabled={photoBusy} data-testid="cprofile-photo-remove">
              <IoTrashOutline /> {t('cprofile.removePhoto')}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickPhoto} data-testid="cprofile-photo-input" />
        </div>
      </div>

      <label className="mt-4 block">
        <span className="label flex justify-between"><span>{t('cprofile.bio')}</span><span className="text-faint">{bio.length}/{BIO_MAX}</span></span>
        <input className="input" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={BIO_MAX}
          placeholder={t('cprofile.bioPlaceholder')} data-testid="cprofile-bio" />
      </label>

      <fieldset className="mt-4">
        <legend className="label">{t('cprofile.links')}</legend>
        <div className="space-y-2">
          {links.map((value, i) => (
            <div key={i} className="flex items-center gap-2">
              <CreatorLinkIcon url={value} className="shrink-0 text-muted" />
              <input className="input" value={value} inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                onChange={(e) => setLinks((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={t('cprofile.linkPlaceholder')} aria-label={`${t('cprofile.links')} ${i + 1}`} data-testid={`cprofile-link-${i}`} />
            </div>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-pink" disabled={saving} data-testid="cprofile-save">{t('cprofile.save')}</button>
        {user?.id && <Link to={`/creator/${user.id}`} className="text-sm text-muted underline hover:text-ink">{t('cprofile.view')}</Link>}
      </div>
    </form>
  );
}

export default CreatorProfileCard;
