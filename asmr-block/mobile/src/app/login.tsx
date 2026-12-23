import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { AuthForm } from '@/components/AuthForm';
import { useAuth } from '@/store/auth';
import { colors } from '@/theme';
import { useTranslation } from 'react-i18next';

export default function LoginScreen() {
  const { t } = useTranslation();
  const login = useAuth((s) => s.login);
  return (
    <AuthForm
      title={t('nav.login')}
      sub={t('auth.loginSub')}
      fields={[
        { key: 'email', label: t('auth.email'), email: true, placeholder: 'email@example.com' },
        { key: 'password', label: t('auth.password'), secure: true },
      ]}
      submitLabel={t('auth.login')}
      onSubmit={async ({ email = '', password = '' }) => {
        await login(email, password);
        router.back();
      }}
      onBeta={() => router.back()}
      note={__DEV__ ? <Text style={styles.dev}>{t('auth.testAccount')}</Text> : null}
      other={{ text: t('auth.newHere'), action: t('nav.signup'), onPress: () => router.replace('/signup') }}
    />
  );
}

const styles = StyleSheet.create({
  dev: { color: colors.faint, fontSize: 14, lineHeight: 20, marginTop: 14 },
});
