import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { colors, display, space } from '@/theme';
import { Button, Field, Label, TextButton } from './ui';
import { useTranslation } from 'react-i18next';

export type AuthField = { key: string; label: string; hint?: string; secure?: boolean; email?: boolean; placeholder?: string };

type Props = {
  title: string;
  sub: string;
  fields: AuthField[];
  submitLabel: string;
  onSubmit: (values: Record<string, string>) => Promise<void>;
  /** 베타로 바로 시작한 뒤 */
  onBeta: () => void;
  /** 보내기 버튼 아래 (약관 안내) */
  note?: ReactNode;
  /** 맨 아래: "처음이세요?" + 회원가입 */
  other: { text: string; action: string; onPress: () => void };
};

/** 로그인·회원가입 공통 틀 (웹 pages/AuthPages.jsx와 같은 순서): 베타 동안은 "베타로 바로 시작"이 먼저, 이메일은 그 아래 */
export function AuthForm({ title, sub, fields, submitLabel, onSubmit, onBeta, note, other }: Props) {
  const { t } = useTranslation();
  const beta = useBetaOpen();
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      await onSubmit(values);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <Text style={styles.sub}>{sub}</Text>
        <BetaLoginButton onDone={onBeta} style={{ marginTop: 28 }} />
        <View style={beta ? styles.email : { marginTop: 28 }}>
          {beta ? <Text style={styles.or}>{t('auth.orEmail')}</Text> : null}
          {fields.map((field) => (
            <View key={field.key} style={styles.field}>
              <Label>{field.label}</Label>
              <Field value={values[field.key] ?? ''} onChangeText={(text) => { setValues((v) => ({ ...v, [field.key]: text })); setError(null); }}
                secureTextEntry={field.secure} autoCapitalize="none" autoCorrect={false} keyboardType={field.email ? 'email-address' : 'default'}
                placeholder={field.placeholder} accessibilityLabel={field.label} testID={`input-${field.key}`} />
              {field.hint ? <Text style={styles.hint}>{field.hint}</Text> : null}
            </View>
          ))}
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button title={submitLabel} variant={beta ? 'secondary' : 'primary'} onPress={() => void submit()} loading={loading} testID="submit" />
          {note}
        </View>
        <View style={styles.other}>
          <Text style={styles.otherText}>{other.text}</Text>
          <TextButton title={other.action} onPress={other.onPress} role="link" testID="auth-other" />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.page, paddingTop: 14, paddingBottom: 48 },
  title: display(32, 1.25),
  sub: { color: colors.muted, fontSize: 16, lineHeight: 24, marginTop: 8 },
  email: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 32, paddingTop: 26 },
  or: { color: colors.muted, fontSize: 15, lineHeight: 22, marginBottom: 20 },
  field: { marginBottom: 22 },
  hint: { color: colors.faint, fontSize: 14, lineHeight: 20, marginTop: 8 },
  error: { color: colors.danger, fontSize: 15, lineHeight: 22, marginBottom: 16 },
  other: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, marginTop: 20 },
  otherText: { color: colors.muted, fontSize: 15, lineHeight: 21 },
});
