import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BetaLoginButton, useBetaOpen } from '@/components/BetaLoginButton';
import { Button, EmptyState } from '@/components/ui';
import { space } from '@/theme';

/** 로그인해야 볼 수 있는 화면(알림·코인 등)을 로그인 없이 열었을 때 */
export function LoginNeeded() {
  const { t } = useTranslation();
  const beta = useBetaOpen();
  return (
    <EmptyState title={t('editorScreen.loginNeeded')} style={{ marginHorizontal: space.page }}>
      <BetaLoginButton style={{ marginTop: space.lg }} />
      <Button title={t('editorScreen.login')} variant={beta ? 'secondary' : 'primary'} onPress={() => router.push('/login')} style={{ marginTop: space.md }}
        testID="login-needed" />
    </EmptyState>
  );
}
