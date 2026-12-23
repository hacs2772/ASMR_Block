import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { followApi } from '@/api/endpoints';
import { queries } from '@/api/queries';
import { notify } from '@/lib/dialog';
import { PersonRow, Setting } from './Setting';

/**
 * 내 정보: 팔로우한 크리에이터 (V26) — @닉네임(누르면 크리에이터 페이지) · 블록 수 + 그만두기.
 * 새 블록이 승인되면 알림함으로 (웹 components/profile/Following.jsx와 같음). 쿼리 키 ['following']
 */
export function Following() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const query = useQuery(queries.following);
  const list = query.data ?? [];

  const unfollow = async (id: number) => {
    try {
      await followApi.unfollow(id);
      notify(t('follow.unfollowed'));
      await queryClient.invalidateQueries({ queryKey: ['following'] });
      await queryClient.invalidateQueries({ queryKey: ['creator', id] });
    } catch (e) {
      notify(t('follow.failed'), (e as Error).message);
    }
  };

  if (!query.data) return null;
  return (
    <Setting title={t('follow.listTitle')} hint={t(list.length ? 'follow.listHint' : 'follow.listEmpty')} testID="following">
      {list.length > 0 ? list.map((c) => (
        <PersonRow key={c.id} nickname={c.nickname} note={t('follow.blocks', { count: c.blockCount })}
          onOpen={() => router.push({ pathname: '/creator/[id]', params: { id: String(c.id) } })}
          action={t('follow.unfollow')} actionLabel={t('follow.unfollowA11y', { name: c.nickname })} onAction={() => void unfollow(c.id)} testID={`unfollow-${c.id}`} />
      )) : null}
    </Setting>
  );
}
