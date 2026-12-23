import React from 'react';
import { create } from 'zustand';
import { IoCloseOutline, IoEllipsisVertical, IoShareOutline } from 'react-icons/io5';
import { Trans, useTranslation } from 'react-i18next';
import Dialog from './Dialog';
import { useNoFabOver } from './Feedback';

/**
 * 홈 화면에 추가 (웹을 앱처럼): 안드로이드·PC 크롬은 버튼 한 번(beforeinstallprompt),
 * 아이폰은 Safari 공유 → 홈 화면에 추가 안내. 카톡 등 앱 안 브라우저면 다른 브라우저로 열라고 안내
 */
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
export const platform = {
  ios: /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document),
  android: /Android/i.test(ua),
  inApp: /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(ua),
};
export const isStandalone = () => typeof window !== 'undefined'
  && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

export const useInstall = create((set) => ({
  isOpen: false,
  prompt: null, // 안드로이드·PC 크롬이 주는 설치 이벤트
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));

/** 앱이 처음 뜰 때 한 번: 크롬의 설치 이벤트를 받아 둠 */
export function listenInstallPrompt() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstall.setState({ prompt: e });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ prompt: null, isOpen: false }));
}

function Step({ n, children }) {
  return (
    <li className="flex items-start gap-4 border-t border-line py-3.5 text-[15px]">
      <span className="w-3 shrink-0 text-faint">{n}</span>
      <span className="leading-relaxed text-ink/90">{children}</span>
    </li>
  );
}

/** 안내 글 안의 굵은 글씨·아이콘 */
const RICH = {
  b: <b />,
  more: <IoEllipsisVertical className="inline" />,
  share: <IoShareOutline className="inline -mt-1" size={17} />,
};
const Rich = ({ k, values }) => <Trans i18nKey={k} components={RICH} values={values} />;

export function InstallModal() {
  const { t } = useTranslation();
  const { isOpen, close, prompt } = useInstall();
  if (!isOpen) return null;

  const install = async () => {
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice.catch(() => null);
    useInstall.setState({ prompt: null });
    close();
  };

  let body;
  if (isStandalone()) {
    body = <p className="text-muted">{t('install.already')}</p>;
  } else if (platform.inApp) {
    body = (
      <ol>
        <Step n={1}><Rich k="install.inApp1" /></Step>
        <Step n={2}><Rich k="install.inApp2" values={{ openIn: t(platform.ios ? 'install.openInSafari' : 'install.openInBrowser') }} /></Step>
        <Step n={3}><Rich k="install.inApp3" values={{ browser: platform.ios ? 'Safari' : t('install.chrome') }} /></Step>
      </ol>
    );
  } else if (prompt) {
    body = (
      <>
        <p className="text-muted">{t('install.oneTap')}</p>
        <button type="button" className="btn-main mt-5 w-full" onClick={install} data-testid="install-now">{t('install.addButton')}</button>
      </>
    );
  } else if (platform.ios) {
    body = (
      <ol>
        <Step n={1}><Rich k="install.ios1" /></Step>
        <Step n={2}><Rich k="install.ios2" /></Step>
        <Step n={3}><Rich k="install.ios3" /></Step>
      </ol>
    );
  } else if (platform.android) {
    body = (
      <ol>
        <Step n={1}><Rich k="install.android1" /></Step>
        <Step n={2}><Rich k="install.android2" /></Step>
        <Step n={3}>{t('install.android3')}</Step>
      </ol>
    );
  } else {
    body = (
      <ol>
        <Step n={1}><Rich k="install.pc1" /></Step>
        <Step n={2}><Rich k="install.pc2" /></Step>
        <Step n={3}><Rich k="install.pc3" /></Step>
      </ol>
    );
  }

  return (
    <Dialog onClose={close} title={t('install.title')} lead={t('install.lead')} testId="install-modal">
      <div className="mt-6">{body}</div>
    </Dialog>
  );
}

/** 휴대폰 첫 화면 장면 아래의 한 줄 안내 (홈 화면에서 연 사람·닫은 사람에게는 안 보임) */
export function InstallBanner() {
  const { t } = useTranslation();
  const open = useInstall((s) => s.open);
  const [hidden, setHidden] = React.useState(() => {
    try { return isStandalone() || localStorage.getItem('installBannerHidden') === '1'; } catch { return isStandalone(); }
  });
  const ref = useNoFabOver('install', !hidden);
  if (hidden) return null;
  const hide = () => {
    setHidden(true);
    try { localStorage.setItem('installBannerHidden', '1'); } catch { /* 괜찮음 */ }
  };
  return (
    <div ref={ref} className="page mt-2 sm:hidden" data-testid="install-banner">
      <div className="flex items-center gap-3 border-y border-line py-1.5">
        <p className="min-w-0 flex-1 text-[14px] leading-snug text-muted">
          <Trans i18nKey="install.banner" components={{ b: <span className="text-ink" /> }} />
        </p>
        <button type="button" className="btn-text shrink-0 text-[14px]" onClick={open}><span>{t('install.bannerHow')}</span></button>
        <button type="button" className="-mr-2 flex h-11 w-9 shrink-0 items-center justify-center text-faint" onClick={hide} aria-label={t('install.bannerClose')}><IoCloseOutline size={20} /></button>
      </div>
    </div>
  );
}
