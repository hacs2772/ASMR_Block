import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { hiddenApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import { notify } from '@/lib/dialog';
import { useHidden } from '@/store/hidden';
import { PersonRow, Setting } from './Setting';

/**
 * 내 정보: 숨긴 크리에이터 (V20) — @닉네임(누르면 크리에이터 페이지) + 다시 보기. 아무도 안 숨겼으면 안 보임
 * (웹 components/profile/HiddenCreators.jsx와 같음). 쿼리 키 ['hidden-creators']
 */
export function HiddenCreators() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const removeHidden = useHidden((s) => s.remove);
  const query = useQuery(queries.hiddenCreators);
  const list = query.data ?? [];

  const unhide = async (id: number) => {
    try {
      await hiddenApi.unhide(id);
      removeHidden(id);
      notify(t('hide.undone'));
      if (list.length === 1 && router.canGoBack()) router.back(); // 마지막 사람이면 빈 화면이 되니 돌아감
      await queryClient.invalidateQueries();
    } catch (e) {
      notify(t('hide.failed'), (e as Error).message);
    }
  };

  if (list.length === 0) return null;
  return (
    <Setting title={t('hide.listTitle')} hint={t('hide.listNote')} testID="hidden-creators">
      {list.map((c) => (
        <PersonRow key={c.id} nickname={c.nickname} onOpen={() => router.push({ pathname: '/creator/[id]', params: { id: String(c.id) } })}
          action={t('hide.unhide')} onAction={() => void unhide(c.id)} testID={`unhide-${c.id}`} />
      ))}
    </Setting>
  );
}
