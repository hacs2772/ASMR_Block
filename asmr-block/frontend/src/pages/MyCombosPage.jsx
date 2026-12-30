import React, { useEffect, useState } from 'react';
import QuickStart from '../components/home/QuickStart';
import { Link, Navigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, playlistApi } from '../api/api';
import BlockLoader from '../components/brand/BlockLoader';
import ComboCard from '../components/playlist/ComboCard';
import LoadFailed from '../components/common/LoadFailed';
import { dropFromPlayer } from '../store/playerStore';
import useAuthStore from '../store/authStore';

/** 내 조합: 바로 듣기 · 블록 편집 · 삭제 */
function MyCombosPage() {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const guest = useAuthStore((s) => !!s.user?.guest);
  const [combos, setCombos] = useState(null);
  const [failed, setFailed] = useState(null);
  const load = () => {
    setFailed(null);
    return playlistApi.mine().then((p) => setCombos(p.content)).catch((e) => setFailed(errorMessage(e)));
  };
  useEffect(() => { if (isAuthenticated) load(); }, [isAuthenticated]);
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: '/me/combos' }} />;

  const remove = async (c) => {
    if (!window.confirm(t('myCombos.confirmDelete', { title: c.title }))) return;
    try { await playlistApi.remove(c.id); dropFromPlayer(c.id); setCombos((l) => l?.filter((x) => x.id !== c.id)); toast.success(t('myCombos.deleted')); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const status = (c) => (c.collect?.sourceOwner ? t('myCombos.fromOwner', { nickname: c.collect.sourceOwner.nickname }) : c.isPublic ? t('common.public') : t('common.private'));

  return (
    <div className="pt-10 sm:pt-14">
      <div className="page flex flex-wrap items-end justify-between gap-4">
        <h1 className="h-page">{t('myCombos.title')}</h1>
        <Link to="/create" className="btn-main" data-testid="make-combo">{t('myCombos.newCombo')}</Link>
      </div>
      {guest && (
        <p className="page mt-4 text-[15px] text-muted" data-testid="claim-nudge">
          {t('claim.nudge')}{' '}
          <Link to="/profile#claim" className="whitespace-nowrap text-lamp-text underline decoration-lamp-text/40 underline-offset-4 hover:decoration-current">{t('claim.title')}</Link>
        </p>
      )}
      {failed && !combos ? <LoadFailed message={failed} onRetry={load} className="page mt-14" /> : combos === null ? <BlockLoader className="mt-16" /> : combos.length === 0 ? (
        <>
          <p className="page mt-4 text-muted">{t('myCombos.empty')}</p>
          <QuickStart title={t('myCombos.quickTitle')} className="mt-14" />
        </>
      ) : (
        <div className="page mt-10 grid gap-x-12 gap-y-14 md:grid-cols-2">
          {combos.map((c) => (
            <ComboCard key={c.id} combo={c} showOwner={false} testId={`my-combo-${c.id}`} status={status(c)}
              actions={(
                <div className="flex shrink-0 gap-5">
                  <Link to={`/create/${c.id}`} className="btn-text"><span>{t('myCombos.edit')}</span></Link>
                  <button type="button" className="btn-text text-faint hover:text-danger" onClick={() => remove(c)}><span>{t('myCombos.delete')}</span></button>
                </div>
              )} />
          ))}
        </div>
      )}
    </div>
  );
}

export default MyCombosPage;
