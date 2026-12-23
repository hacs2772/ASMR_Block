import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { Field, Fold, Label } from '@/components/ui';
import { colors } from '@/theme';
import { useTranslation } from 'react-i18next';

export type EnglishText = { titleEn: string; recordedPlaceEn: string; descriptionEn: string };
export const EMPTY_ENGLISH: EnglishText = { titleEn: '', recordedPlaceEn: '', descriptionEn: '' };

/** 영어로도 적기 (선택, 접힘): 영어 화면에 보이는 제목·녹음한 곳·한 줄 소개. 올리기·고치기 같이 씀 (웹 EnglishFields와 같은 칸) */
export function EnglishFields({ value, onChange, initiallyOpen = false, style }: {
  value: EnglishText; onChange: (next: EnglishText) => void; initiallyOpen?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const field = (key: keyof EnglishText, label: string, ph: string, max: number) => (
    <>
      <Label style={{ marginTop: 22 }}>{label}</Label>
      <Field value={value[key]} onChangeText={(v) => onChange({ ...value, [key]: v })} maxLength={max} placeholder={ph} accessibilityLabel={label}
        autoCapitalize="sentences" testID={`en-${key}`} />
    </>
  );
  return (
    <Fold title={t('upload.enTitle')} open={initiallyOpen} style={style} testID="en-fields">
      <Text style={styles.hint}>{t('upload.enHint')}</Text>
      {field('titleEn', t('upload.enName'), t('upload.enNamePh'), 60)}
      {field('recordedPlaceEn', t('upload.enPlace'), t('upload.enPlacePh'), 60)}
      {field('descriptionEn', t('upload.enNote'), t('upload.enNotePh'), 120)}
    </Fold>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.muted, fontSize: 15, lineHeight: 22 },
});
