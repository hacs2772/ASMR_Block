import React, { useState } from 'react';
import { IoPulse } from 'react-icons/io5';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { errorMessage, tingleApi } from '../../api/api';
import { blocksPlayingAt } from '../../lib/tingle';
import useAuthStore from '../../store/authStore';

/**
 * 듣는 중 "팅글 왔어요": 지금 나오는 블록(첫째 줄 + 둘째 줄)에 표시 (V26).
 * 하루에 한 블록 한 번만 세고, 같은 블록에서 다시 누르면 표시를 지움.
 * 표시는 요즘 팅글 많이 오는 블록·크리에이터 통계·내 취향에 쓰임
 */
function TingleMarkButton({ combo, seconds }) {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [marked, setMarked] = useState([]);
  const [busy, setBusy] = useState(false);
  const now = blocksPlayingAt(combo, seconds);
  const on = now.length > 0 && now.every((b) => marked.includes(b.blockId));

  const press = async () => {
    if (busy) return;
    if (!isAuthenticated) {
      toast.info(t('tingleMark.loginFirst'));
      return;
    }
    if (!now.length) {
      toast.info(t('tingleMark.nothing'));
      return;
    }
    setBusy(true);
    try {
      const ids = now.map((b) => b.blockId);
      if (on) {
        await tingleApi.unmark(ids);
        setMarked((m) => m.filter((id) => !ids.includes(id)));
        toast.info(t('tingleMark.undone'));
      } else {
        const res = await tingleApi.mark(ids, combo.id);
        const got = res?.marked || [];
        if (!got.length) {
          toast.info(t('tingleMark.own'));
          return;
        }
        setMarked((m) => [...new Set([...m, ...got])]);
        const titles = now.filter((b) => got.includes(b.blockId)).map((b) => b.title).join(' · ');
        toast.success(t('tingleMark.done', { title: titles }));
      }
    } catch (e) {
      toast.error(errorMessage(e, t('tingleMark.failed')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={press} disabled={busy} aria-pressed={on} title={t('tingleMark.hint')}
      className={`chip gap-1.5 px-3 py-1.5 text-sm ${on ? 'chip-on' : ''}`} data-testid="tingle-mark">
      <IoPulse /> {t('tingleMark.button')}
    </button>
  );
}

export default TingleMarkButton;
