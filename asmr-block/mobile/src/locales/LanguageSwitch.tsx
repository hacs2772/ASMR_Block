import { useTranslation } from 'react-i18next';
import { Segmented } from '@/components/ui';
import { useAuth } from '@/store/auth';
import { LANGS, type Lang } from '.';

/** 언어 고르기 (한국어 · English): 이 기기에 기억 + 로그인했으면 계정에도 (웹 locales/LanguageSwitch.jsx와 같음) */
export function LanguageSwitch() {
  const { i18n } = useTranslation();
  const changeLanguage = useAuth((s) => s.changeLanguage);
  return (
    <Segmented<Lang> style={{ width: 152 }} value={i18n.language === 'en' ? 'en' : 'ko'} onChange={(l) => void changeLanguage(l)}
      items={LANGS.map((l) => ({ key: l.code, label: l.label, testID: `lang-${l.code}` }))} />
  );
}
