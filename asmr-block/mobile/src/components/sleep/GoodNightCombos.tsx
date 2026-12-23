import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { sleepApi } from '@/api/endpoints';
import type { GoodCombo } from '@/api/types';
import { ComboRow, openCombo } from '@/components/ComboCard';
import { SectionTitle } from '@/components/ui';
import { goodComboLine } from '@/lib/sleepLog';
import { useAuth } from '@/store/auth';

/**
 * 홈: 잘 잤던 날 들은 조합 (최근 30일 잘 잔 밤이 많은 순, 최대 3개) → 누르면 다시 듣기.
 * 없으면 아무것도 안 보임 (웹 components/sleep/GoodNightCombos.jsx와 같음). 쿼리 키 ['sleep', 'good-combos']
 */
export function GoodNightCombos() {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const query = useQuery({ queryKey: ['sleep', 'good-combos'], queryFn: sleepApi.goodCombos, enabled: signedIn });
  const list = query.data ?? [];
  if (!signedIn || list.length === 0) return null;
  return (
    <View style={{ marginTop: 44 }} testID="good-combos">
      <SectionTitle hint={t('sleepLog.goodLead')}>{t('sleepLog.goodTitle')}</SectionTitle>
      {list.map((g) => <GoodComboRow key={g.combo.id} good={g} />)}
    </View>
  );
}

/** 잘 잤던 조합 한 줄: 작은 나무판 + 이름 + "잘 잔 밤 2번 · 마지막 11월 15일 밤" (내 정보 이번 주 리포트에서도 씀) */
export function GoodComboRow({ good }: { good: GoodCombo }) {
  const { t } = useTranslation();
  return <ComboRow playlist={good.combo} line={keepParts(goodComboLine(good))} accessibilityLabel={t('sleepLog.replayA11y', { title: good.combo.title })}
    onPress={() => openCombo(good.combo.id, true)} testID={`good-combo-${good.combo.id}`} />;
}

/** 좁으면 " · " 앞뒤에서만 줄바꿈 ("11월 16일 / 밤"처럼 갈라지지 않게 각 부분의 띄어쓰기를 줄바꿈 안 되는 띄어쓰기로) */
const keepParts = (text: string) => text.split(' · ').map((part) => part.replace(/ /g, '\u00A0')).join(' · ');
