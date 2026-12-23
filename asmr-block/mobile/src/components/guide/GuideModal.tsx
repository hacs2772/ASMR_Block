import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Sheet, SHEET_MAX } from '@/components/Sheet';
import type { GuideStep } from '@/lib/guide';
import { colors, display, space } from '@/theme';
import { Button, LitDot } from '@/components/ui';
import { GuideArt } from './GuideArt';
import { useTranslation } from 'react-i18next';

type Props = { visible: boolean; steps: GuideStep[]; onClose: () => void; finishLabel?: string };

/** 사용법 창: 움직이는 그림 + 한 줄 설명, 몇 번째인지 작은 불빛, 건너뛰기·다음 (웹 components/guide/GuideModal.jsx와 같음) */
export function GuideModal({ visible, steps, onClose, finishLabel }: Props) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const { width } = useWindowDimensions();
  // 닫을 때 처음 장으로 돌려 둠 (다시 열면 1장부터)
  const finish = () => { setIndex(0); onClose(); };
  const step = steps[Math.min(index, steps.length - 1)];
  const last = index >= steps.length - 1;
  if (!step) return null;

  return (
    <Sheet visible={visible} onClose={finish} bare testID="guide-modal">
      <GuideArt key={`${step.art}-${index}`} kind={step.art} width={Math.min(width, SHEET_MAX)} />
      <View style={styles.words}>
        <Text style={styles.title} accessibilityRole="header" testID="guide-title">{step.title}</Text>
        <Text style={styles.body}>{step.body}</Text>
        <View style={styles.row}>
          <View style={styles.dots}>
            {steps.map((s, i) => (
              <Pressable key={s.title} onPress={() => setIndex(i)} accessibilityRole="button" accessibilityLabel={t('guideModal.nth', { n: i + 1 })}
                accessibilityState={{ selected: i === index }} style={styles.dot}>
                {i === index ? <LitDot /> : <View style={styles.dotOff} />}
              </Pressable>
            ))}
          </View>
          {last ? null : <Button title={t('guideModal.skip')} variant="ghost" onPress={finish} style={{ paddingHorizontal: 12 }} testID="guide-skip" />}
          <Button title={last ? finishLabel ?? t('guideModal.finishWelcome') : t('guideModal.next')} onPress={() => (last ? finish() : setIndex(index + 1))}
            style={{ minWidth: 108 }} testID="guide-next" />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  words: { paddingHorizontal: space.page, paddingTop: 22, paddingBottom: 20 },
  title: display(24, 1.35),
  body: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 8, minHeight: 92 }, // 장마다 버튼이 들썩이지 않게 (네 줄)
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  dots: { flexDirection: 'row', marginRight: 'auto', marginLeft: -9 },
  dot: { width: 24, height: 44, alignItems: 'center', justifyContent: 'center' },
  dotOff: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.hairStrong },
});
