import { router } from 'expo-router';
import { View } from 'react-native';
import { AuthForm } from '@/components/AuthForm';
import { LegalNote } from '@/components/LegalNote';
import { useAuth } from '@/store/auth';
import { useTranslation } from 'react-i18next';

export default function SignupScreen() {
  const { t } = useTranslation();
  const signup = useAuth((s) => s.signup);
  return (
    <AuthForm
      title={t('nav.signup')}
      sub={t('auth.signupSub')}
      fields={[
        { key: 'email', label: t('auth.email'), email: true, placeholder: 'email@example.com' },
        { key: 'nickname', label: t('auth.nickname'), hint: t('auth.nicknameHint') },
        { key: 'password', label: t('auth.password'), hint: t('auth.pwHint'), secure: true },
      ]}
      submitLabel={t('auth.signupSubmit')}
      onSubmit={async ({ email = '', password = '', nickname = '' }) => {
        await signup(email, password, nickname);
        router.back();
      }}
      onBeta={() => router.back()}
      note={<View style={{ marginTop: 16 }}><LegalNote kind="signup" extra={t('legal.under14')} /></View>}
      other={{ text: t('auth.haveAccount'), action: t('auth.login'), onPress: () => router.replace('/login') }}
    />
  );
}
