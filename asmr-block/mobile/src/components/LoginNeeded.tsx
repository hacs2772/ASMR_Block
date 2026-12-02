import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BetaLoginButton } from '@/components/BetaLoginButton';
import { Button, EmptyState } from '@/components/ui';
import { space } from '@/theme';

/** 로그인해야 볼 수 있는 화면(알림·코인 등)을 로그인 없이 열었을 때 */
export function LoginNeeded() {
  const { t } = useTranslation();
  return (
    <EmptyState icon="lock-closed-outline" title={t('editorScreen.loginNeeded')}>
      <BetaLoginButton style={{ marginTop: space.md }} />
      <Button title={t('editorScreen.login')} onPress={() => router.push('/login')} style={{ alignSelf: 'stretch', marginTop: space.md }}
        testID="login-needed" />
    </EmptyState>
  );
}
