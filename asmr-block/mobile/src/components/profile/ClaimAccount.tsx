import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/AppText';
import { LegalNote } from '@/components/LegalNote';
import { Button, Field, Label } from '@/components/ui';
import { notify } from '@/lib/dialog';
import { useAuth } from '@/store/auth';
import { colors } from '@/theme';
import { Setting } from './Setting';

type Key = 'email' | 'password' | 'confirm';

/** 베타 손님만 보이는 "내 계정으로 만들기": 이메일·비밀번호만 정하면 조합·블록·코인은 그대로 (웹 components/profile/ClaimAccount.jsx와 같음) */
export function ClaimAccount({ open: startOpen = false }: { open?: boolean }) {
  const { t } = useTranslation();
  const guest = useAuth((s) => !!s.user?.guest);
  const claim = useAuth((s) => s.claim);
  const [open, setOpen] = useState(startOpen);
  const [form, setForm] = useState<Record<Key, string>>({ email: '', password: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!guest) return null;

  const submit = async () => {
    if (busy) return;
    if (form.password.length < 8) return setError(t('claim.short'));
    if (form.password !== form.confirm) return setError(t('claim.mismatch'));
    setBusy(true);
    try {
      await claim(form.email, form.password);
      notify(t('claim.done'));
    } catch (e) {
      setError((e as Error).message || t('claim.failed'));
    } finally {
      setBusy(false);
    }
  };
  const field = (key: Key, hint?: string) => (
    <View style={styles.field}>
      <Label>{t(`claim.${key}`)}</Label>
      <Field value={form[key]} onChangeText={(v) => { setForm((f) => ({ ...f, [key]: v })); setError(null); }}
        secureTextEntry={key !== 'email'} autoCapitalize="none" autoCorrect={false} keyboardType={key === 'email' ? 'email-address' : 'default'}
        autoComplete={key === 'email' ? 'email' : 'new-password'} accessibilityLabel={t(`claim.${key}`)} testID={`claim-${key}`} />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );

  return (
    <Setting title={t('claim.title')} hint={t('claim.lead')} testID="claim">
      {!open ? <Button title={t('claim.open')} onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start' }} testID="claim-open" /> : (
        <>
          {field('email')}
          {field('password', t('claim.passwordHint'))}
          {field('confirm')}
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button title={t('claim.submit')} onPress={() => void submit()} loading={busy} testID="claim-submit" />
          <View style={{ marginTop: 16 }}><LegalNote kind="signup" extra={t('legal.under14')} /></View>
        </>
      )}
    </Setting>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 22 },
  hint: { color: colors.faint, fontSize: 14, lineHeight: 20, marginTop: 8 },
  error: { color: colors.danger, fontSize: 15, lineHeight: 22, marginBottom: 16 },
});
