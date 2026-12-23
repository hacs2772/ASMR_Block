import React, { useState } from 'react';
import { IoHeart, IoHeartOutline } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, wishApi } from '../../api/api';

/** 블록 찜하기 하트 (V25): 나중에 사거나 담으려고. 내 블록함에 들어오면 서버가 찜에서 뺌 */
function WishButton({ block, onChange, className = '' }) {
  const { t } = useTranslation();
  const [wished, setWished] = useState(!!block.wished);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      const res = wished ? await wishApi.remove(block.id) : await wishApi.add(block.id);
      setWished(!wished);
      toast.success(res.data?.message);
      onChange?.(block, !wished);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={wished}
      aria-label={wished ? t('wish.remove', { title: block.title }) : t('wish.add', { title: block.title })}
      data-testid={`wish-${block.id}`}
      className={`flex h-11 w-9 shrink-0 items-center justify-center ${wished ? 'text-lamp-text' : 'text-faint hover:text-ink'} ${className}`}>
      {wished ? <IoHeart size={18} /> : <IoHeartOutline size={18} />}
    </button>
  );
}

export default WishButton;
