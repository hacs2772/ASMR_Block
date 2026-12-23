import { useState } from 'react';
import { colors } from '@/theme';

/** 당겨서 새로 고침 (RefreshControl에 그대로 넣음): 손으로 당겼을 때만 동그라미, 앱으로 돌아와 저절로 새로 받을 때는 조용히 */
export function usePullRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    setRefreshing(true);
    void refetch().finally(() => setRefreshing(false));
  };
  return { refreshing, onRefresh, tintColor: colors.muted };
}
