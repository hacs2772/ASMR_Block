import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { feedbackApi } from '@/api/endpoints';
import { Setting } from '@/components/profile/Setting';
import { notify } from '@/lib/dialog';
import { colors } from '@/theme';
import { Button, Field } from './ui';
import { useTranslation } from 'react-i18next';

/** 의견 보내기 (도움말 화면). 로그인 없이도 보낼 수 있어요 */
export function FeedbackForm({ page = 'app/help' }: { page?: string }) {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const send = async () => {
    if (message.trim().length < 2) {
      notify(t('feedback.tooShort'));
      return;
    }
    setSending(true);
    try {
      await feedbackApi.send({ message: message.trim(), contact: contact.trim() || null, page });
      setMessage('');
      setContact('');
      setSent(true);
    } catch (e) {
      notify(t('feedback.sendFailed'), (e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Setting title={t('feedback.title')} hint={t('feedback.lead')} testID="feedback-form">
      <Field value={message} onChangeText={(text) => { setMessage(text); setSent(false); }} placeholder={t('feedback.placeholder')} accessibilityLabel={t('feedback.title')}
        multiline maxLength={2000} textAlignVertical="top" testID="feedback-message" />
      <Field value={contact} onChangeText={setContact} placeholder={t('feedback.contact')} accessibilityLabel={t('feedback.contact')} style={{ marginTop: 12 }}
        autoCapitalize="none" keyboardType="email-address" maxLength={100} testID="feedback-contact" />
      <Button title={t('feedback.send')} variant="secondary" onPress={() => void send()} loading={sending} style={{ marginTop: 14 }} testID="feedback-send" />
      {sent ? <Text style={styles.thanks} accessibilityLiveRegion="polite">{t('feedback.thanks')}</Text> : null}
    </Setting>
  );
}

const styles = StyleSheet.create({
  thanks: { color: colors.primaryText, fontSize: 15, lineHeight: 22, marginTop: 14 },
});
