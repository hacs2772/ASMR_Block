import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Bench } from '@/components/brand/Bench';
import { FeedbackForm } from '@/components/FeedbackForm';
import { GuideModal } from '@/components/guide/GuideModal';
import { Setting } from '@/components/profile/Setting';
import { guideSteps } from '@/lib/guide';
import { adPrivacyRequired, openAdPrivacy } from '@/lib/adMob';
import { privacyUrl, termsUrl } from '@/lib/links';
import { TextButton } from '@/components/ui';
import { colors, display, space } from '@/theme';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from '@/locales/LanguageSwitch';

/** 사전 help.steps.{key} (title · body) */
const STEPS = ['s1', 's2', 's3', 's4'];
/** 단어장: 사전 tingle.words.{key} (word · body). 한국어 화면에서는 영어 이름도 작게 */
const WORDS = [{ key: 'tingle', en: 'Tingle' }, { key: 'trigger', en: 'Trigger' }, { key: 'layered', en: 'Layered' }, { key: 'noTalking', en: 'No talking' }];
/** 설명 아래 나무판: 탭핑·바스락·촛불(귓속말) 위에 빗소리를 겹친 조합 (웹 pages/GuidePage.jsx와 같음) */
const EXAMPLE = {
  main: [{ code: 'tap.tapping', duration: 240 }, { code: 'crinkle.leaf', duration: 180 }, { code: 'whisper.whisper', duration: 240 }, { code: 'scratch.brush', duration: 180 }, { code: 'tap.keyboard', duration: 240 }],
  mix: [{ code: 'rain.rain', duration: 360, startSeconds: 180 }, { code: 'nature.fire', duration: 240, startSeconds: 660 }],
};

/** 도움말 (오른쪽 위 ?): 처음 온 사람을 위한 팅글 설명 · 쓰는 법 · 단어장 · 의견 보내기 */
export default function HelpScreen() {
  const { t, i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const [tour, setTour] = useState(false);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <View style={styles.page}>
        <Text style={styles.title} accessibilityRole="header">{t('tingle.what')}</Text>
        <Text style={styles.lead}>{t('tingle.whatBody')} {t('help.lead')}</Text>
      </View>
      <Bench combo={EXAMPLE} u={30} s={0.9} h={7.4} width={width} on={0.62} fade={false} style={{ marginTop: 14 }} />

      <Setting title={t('help.howTitle')} style={{ borderTopWidth: 0 }}>
        {STEPS.map((s) => (
          <View key={s} style={styles.row}>
            <Text style={styles.rowTitle}>{t(`help.steps.${s}.title`)}</Text>
            <Text style={styles.rowBody}>{t(`help.steps.${s}.body`)}</Text>
          </View>
        ))}
        <TextButton title={t('help.replay')} onPress={() => setTour(true)} style={{ marginTop: 4 }} testID="guide-replay" />
      </Setting>

      <Setting title={t('help.glossary')}>
        {WORDS.map((w) => (
          <View key={w.key} style={styles.row}>
            <Text style={styles.word}>{t(`tingle.words.${w.key}.word`)}{i18n.language !== 'en' ? <Text style={styles.wordEn}>   {w.en}</Text> : null}</Text>
            <Text style={styles.rowBody}>{t(`tingle.words.${w.key}.body`)}</Text>
          </View>
        ))}
      </Setting>

      <View style={[styles.page, styles.more]}>
        <TextButton title={t('tingleTest.entry')} onPress={() => router.push('/tingle-test')} role="link" testID="help-tingle-test" />
        <TextButton title={t('help.requests')} onPress={() => router.push('/requests')} role="link" testID="help-requests" />
        {adPrivacyRequired() ? <TextButton title={t('ads.privacy')} onPress={() => void openAdPrivacy()} testID="help-ad-privacy" /> : null}
      </View>

      <FeedbackForm />

      <Setting title={t('lang.label')}><LanguageSwitch /></Setting>

      <View style={[styles.page, styles.legal]}>
        <TextButton title={t('legal.terms')} color={colors.muted} onPress={() => void Linking.openURL(termsUrl())} role="link" />
        <TextButton title={t('legal.privacy')} color={colors.muted} onPress={() => void Linking.openURL(privacyUrl())} role="link" />
      </View>
      <GuideModal visible={tour} steps={guideSteps('full')} onClose={() => setTour(false)} finishLabel={t('help.gotIt')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  page: { marginHorizontal: space.page },
  title: display(32, 1.25),
  lead: { color: colors.muted, fontSize: 16, lineHeight: 25, marginTop: 12 },
  row: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 16 },
  rowTitle: { color: colors.text, fontSize: 17, lineHeight: 24 },
  rowBody: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 3 },
  word: display(21),
  wordEn: { color: colors.faint, fontSize: 14, letterSpacing: 0 },
  more: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 20, paddingBottom: 28 },
  legal: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 18 },
});
