import React from 'react';
import { create } from 'zustand';
import { IoLogoApple, IoLogoGooglePlaystore } from 'react-icons/io5';
import { useTranslation } from 'react-i18next';
import Dialog from './Dialog';
import { useInstall } from './Install';

/** 앱 받기 버튼을 누르면 뜨는 "출시 전" 안내 (어느 화면에서나 열 수 있게 전역 상태) */
export const useComingSoon = create((set) => ({
  store: null,
  open: (store) => set({ store }),
  close: () => set({ store: null }),
}));

const STORE_NAME = { ios: 'App Store', android: 'Google Play', app: 'App Store · Google Play' };

export function ComingSoonModal() {
  const { t } = useTranslation();
  const { store, close } = useComingSoon();
  if (!store) return null;
  return (
    <Dialog onClose={close} over={STORE_NAME[store]} title={t('comingSoon.title')} lead={t('comingSoon.body', { store: STORE_NAME[store] })} testId="coming-soon">
      <div className="mt-7 border-t border-line pt-6">
        <p className="font-medium">{t('comingSoon.installTitle')}</p>
        <p className="mt-1 text-[15px] text-muted">{t('comingSoon.installHint')}</p>
        <button type="button" className="btn-main mt-5 w-full" data-testid="open-install"
          onClick={() => { close(); useInstall.getState().open(); }}>{t('comingSoon.installHow')}</button>
      </div>
    </Dialog>
  );
}

/** App Store / Google Play 버튼 (누르면 출시 전 안내) */
export function AppBadges({ className = '' }) {
  const { t } = useTranslation();
  const open = useComingSoon((s) => s.open);
  const badge = 'inline-flex min-h-[52px] items-center gap-3 rounded-[10px] px-4 text-left text-ink shadow-[inset_0_0_0_1px_rgba(245,240,231,.2)] transition hover:bg-ink/5';
  const label = (name) => <span className="leading-tight"><span className="block text-[15px] font-medium">{name}</span><span className="mt-0.5 block text-[13px] text-muted">{t('common.soon')}</span></span>;
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <button type="button" className={badge} onClick={() => open('ios')} data-testid="badge-ios"><IoLogoApple size={23} />{label('App Store')}</button>
      <button type="button" className={badge} onClick={() => open('android')} data-testid="badge-android"><IoLogoGooglePlaystore size={20} />{label('Google Play')}</button>
    </div>
  );
}
