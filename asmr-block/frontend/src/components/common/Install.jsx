import React from 'react';
import { create } from 'zustand';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { IoAddOutline, IoBookOutline, IoChevronBack, IoChevronForward, IoCloseOutline, IoCopyOutline, IoEllipsisVertical, IoShareOutline } from 'react-icons/io5';
import { Trans, useTranslation } from 'react-i18next';
import useAuthStore from '../../store/authStore';
import Dialog from './Dialog';
import { useNoFabOver } from './Feedback';

/**
 * 홈 화면에 추가 (웹을 앱처럼): 안드로이드·PC 크롬은 버튼 한 번(beforeinstallprompt),
 * 아이폰은 버튼으로 바로 설치할 수 없어서(애플이 막음) Safari 공유 → 홈 화면에 추가를 그림으로 안내.
 * 카톡 등 앱 안 브라우저면 다른 브라우저로 열라고 안내.
 * 아이폰 홈 화면 앱은 Safari와 저장 공간이 따로라 처음 열면 로그인이 풀려 있음 → 베타 손님은 먼저 내 계정으로 만들게 안내
 */
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
export const platform = {
  ios: /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document),
  android: /Android/i.test(ua),
  // 아이폰의 Safari 아닌 브라우저 (크롬·엣지·파이어폭스·웨일…): 공유 버튼 자리가 다름
  iosOther: /CriOS|EdgiOS|FxiOS|OPT\/|Whale|DuckDuckGo/i.test(ua),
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
      <span className="min-w-0 flex-1 leading-relaxed text-ink/90">{children}</span>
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

/** 아이폰 화면의 그 자리: 눌러야 할 것만 밝게 */
const Spot = ({ children }) => <span className="install-spot">{children}</span>;
const PIECE = 'mt-3 flex h-12 items-center rounded-[10px] bg-ink/5 px-4 text-[15px] text-faint';
function SafariBar() {
  return (
    <span className={`${PIECE} justify-between`} aria-hidden="true">
      <IoChevronBack size={20} /><IoChevronForward size={20} /><Spot><IoShareOutline size={21} /></Spot><IoBookOutline size={19} /><IoCopyOutline size={19} />
    </span>
  );
}

function IosSteps() {
  const { t } = useTranslation();
  return (
    <ol data-testid="install-ios">
      <Step n={1}><Rich k={platform.iosOther ? 'install.iosShareOther' : 'install.iosShare'} />{!platform.iosOther && <SafariBar />}</Step>
      <Step n={2}><Rich k="install.iosAdd" />
        <span className={`${PIECE} justify-between text-ink`} aria-hidden="true">{t('install.rowAdd')}<Spot><IoAddOutline size={21} /></Spot></span>
      </Step>
      <Step n={3}><Rich k="install.iosDone" />
        <span className={`${PIECE} gap-3 text-ink`} aria-hidden="true">
          <img src="/icon-192.png" alt="" width="30" height="30" className="rounded-[7px]" />ASMR Block<span className="ml-auto"><Spot>{t('install.confirm')}</Spot></span>
        </span>
      </Step>
    </ol>
  );
}

/** 홈 화면 앱에서 다시 로그인해야 하는 것 (아이폰만 저장 공간이 따로) */
function AccountNote({ onGo }) {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuthStore();
  if (!platform.ios || !isAuthenticated) return null;
  return (
    <div className="border-t border-line py-4 text-[15px] leading-relaxed text-muted" data-testid="install-account">
      <p>{t(user?.guest ? 'install.guestNote' : 'install.loginNote')}</p>
      {user?.guest && <Link to="/profile#claim" onClick={onGo} className="btn-text mt-1"><span>{t('install.guestGo')}</span></Link>}
    </div>
  );
}

const copyAddress = (t) => navigator.clipboard?.writeText(window.location.origin)
  .then(() => toast.success(t('install.copied')))
  .catch(() => window.prompt(t('share.copyPrompt'), window.location.origin));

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
      <>
      <ol>
        <Step n={1}><Rich k="install.inApp1" /></Step>
        <Step n={2}><Rich k="install.inApp2" values={{ openIn: t(platform.ios ? 'install.openInSafari' : 'install.openInBrowser') }} /></Step>
        <Step n={3}><Rich k="install.inApp3" values={{ browser: platform.ios ? 'Safari' : t('install.chrome') }} /></Step>
      </ol>
      <button type="button" className="btn-line mt-3 w-full" onClick={() => copyAddress(t)} data-testid="install-copy">{t('install.copy')}</button>
      </>
    );
  } else if (prompt) {
    body = (
      <>
        <p className="text-muted">{t('install.oneTap')}</p>
        <button type="button" className="btn-main mt-5 w-full" onClick={install} data-testid="install-now">{t('install.addButton')}</button>
      </>
    );
  } else if (platform.ios) {
    body = <><AccountNote onGo={close} /><IosSteps /></>;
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
    <Dialog onClose={close} title={t('install.title')} lead={t(platform.ios && !platform.inApp && !isStandalone() ? 'install.iosLead' : 'install.lead')} testId="install-modal">
      <div className="mt-6">{body}</div>
    </Dialog>
  );
}

/** 아이폰 홈 화면에서 처음 연 사람: Safari에서 쓰던 조합은 로그인해야 나옴 (모르고 새 손님으로 시작하면 조합이 사라진 줄 앎) */
export function ReturnBanner() {
  const { t } = useTranslation();
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  const on = platform.ios && isStandalone() && !signedIn;
  const ref = useNoFabOver('return', on);
  if (!on) return null;
  return (
    <div ref={ref} className="page mt-2" data-testid="return-banner">
      <div className="flex items-center gap-4 border-y border-line py-3">
        <p className="min-w-0 flex-1 text-[15px] leading-snug text-muted">{t('install.returnNote')}</p>
        <Link to="/login" className="btn-line btn-sm shrink-0">{t('nav.login')}</Link>
      </div>
    </div>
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
      <div className="flex items-center gap-3 border-y border-line py-3">
        <img src="/icon-192.png" alt="" width="44" height="44" className="shrink-0 rounded-[10px]" />
        <p className="min-w-0 flex-1 leading-snug">
          <span className="block text-[15px] font-medium">{t('install.bannerTitle')}</span>
          <span className="block text-[14px] text-muted">{t('install.bannerBody')}</span>
        </p>
        <button type="button" className="btn-line btn-sm shrink-0" onClick={open} data-testid="install-open">{t('install.bannerHow')}</button>
        <button type="button" className="-mr-2 flex h-11 w-9 shrink-0 items-center justify-center text-faint" onClick={hide} aria-label={t('install.bannerClose')}><IoCloseOutline size={20} /></button>
      </div>
    </div>
  );
}
