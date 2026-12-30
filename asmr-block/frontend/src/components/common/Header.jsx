import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { IoChevronBack, IoCloseOutline, IoMenuOutline, IoPersonOutline } from 'react-icons/io5';
import { isStandalone, platform, useInstall } from './Install';
import { useTranslation } from 'react-i18next';
import LanguageSwitch from '../../locales/LanguageSwitch';
import { useServerStatus } from '../../lib/serverStatus';
import useAuthStore from '../../store/authStore';
import LogoMark from '../brand/LogoMark';
import { useComingSoon } from './ComingSoon';
import { useFeedback } from './Feedback';
import NotificationBell from './Notifications';

/** 큰 메뉴 (고른 메뉴 아래에 작은 불빛) */
export const NAV = [
  { to: '/shop', labelKey: 'nav.shop' },
  { to: '/create', labelKey: 'nav.create' },
  { to: '/combos', labelKey: 'nav.combos' },
  { to: '/sell', labelKey: 'nav.sell' },
  { to: '/guide', labelKey: 'nav.guide' },
];

export function Logo() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label={t('nav.home')}>
      <LogoMark size={32} />
      <span className="whitespace-nowrap font-display text-[20px] leading-none max-[359px]:text-[17px]">ASMR Block</span>
    </Link>
  );
}

/** 아이폰 홈 화면에서 열면 브라우저의 뒤로 버튼이 없어서 머리글에 (처음 연 화면이면 홈으로) */
function BackButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!platform.ios || !isStandalone() || pathname === '/') return null;
  return (
    <button type="button" className="-ml-3 -mr-1 flex h-11 w-10 shrink-0 items-center justify-center text-muted hover:text-ink" aria-label={t('nav.back')} data-testid="nav-back"
      onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))}><IoChevronBack size={24} /></button>
  );
}

/** 맨 위에 붙는 머리글. 첫 화면 맨 위에서는 사진 위에 투명하게, 내려가면 어두운 바탕 */
function Header() {
  const { t } = useTranslation();
  const { user, isAuthenticated, logout } = useAuthStore();
  const openApp = useComingSoon((s) => s.open);
  const trouble = useServerStatus((s) => s.trouble || s.back);
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  // 로그인하면 보던 화면으로 (로그인·가입 화면에서는 원래 돌아갈 곳 그대로)
  const back = /^\/(login|signup)/.test(pathname) ? state : pathname === '/' ? undefined : { from: pathname + search };
  const [menuOpen, setMenuOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const userRef = useRef(null);
  // 관리자 계정으로 로그인했을 때만 "관리자" 메뉴
  const isAdmin = isAuthenticated && user?.role === 'ADMIN';

  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY < 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  // 다른 화면으로 가면 메뉴 닫기
  useEffect(() => { setMenuOpen(false); setUserOpen(false); }, [pathname]);
  useEffect(() => {
    if (!userOpen) return undefined;
    const onDown = (e) => { if (!userRef.current?.contains(e.target)) setUserOpen(false); };
    const onKey = (e) => e.key === 'Escape' && setUserOpen(false);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [userOpen]);
  // 펼친 메뉴 뒤 화면이 같이 움직이지 않게
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const clear = atTop && !menuOpen && !trouble;
  return (
    <>
      <header className={`sticky top-0 z-50 transition-colors duration-300 ${clear ? (pathname === '/' ? '' : 'bg-night') : menuOpen ? 'bg-night' : 'bg-night/[0.88] shadow-[0_1px_0_rgba(245,240,231,.08)] backdrop-blur-md'}`}>
        <div className="page flex h-16 items-center gap-1.5 sm:h-[72px] sm:gap-3">
          <BackButton />
          <Logo />

          <nav className="tabs ml-auto hidden items-center !gap-6 lg:flex xl:!gap-8" aria-label={t('nav.main')}>
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => `tab !pb-0 after:!bottom-1 ${isActive ? '' : '!text-ink/75 hover:!text-ink'}`} data-testid={`nav-${item.to.slice(1)}`}>{t(item.labelKey)}</NavLink>
            ))}
            {isAdmin && <NavLink to="/admin" className={({ isActive }) => `tab !pb-0 after:!bottom-1 ${isActive ? '' : '!text-ink/75 hover:!text-ink'}`} data-testid="nav-admin">{t('nav.admin')}</NavLink>}
            <button type="button" className="tab hidden !pb-0 !text-ink/75 hover:!text-ink xl:inline-flex" onClick={() => openApp('app')} data-testid="header-get-app">{t('nav.app')}</button>
          </nav>

          <div className="ml-auto flex items-center gap-1 lg:ml-5 sm:gap-2">
            <LanguageSwitch compact className="hidden sm:flex" />
            {isAuthenticated ? (
              <>
                <NotificationBell />
                <div className="relative" ref={userRef}>
                  <button type="button" className="flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-[15px] text-ink/80 hover:text-ink"
                    onClick={() => setUserOpen((v) => !v)} aria-expanded={userOpen} data-testid="user-menu">
                    <IoPersonOutline size={21} />
                    <span className="hidden max-w-[8rem] truncate sm:inline">{user?.nickname}</span>
                  </button>
                  {userOpen && (
                    <div className="card fade-in absolute right-0 top-12 w-56 overflow-hidden py-1.5 shadow-2xl">
                      <MenuLink to="/me/combos">{t('nav.myCombos')}</MenuLink>
                      <MenuLink to="/sell#mine">{t('nav.myUploads')}</MenuLink>
                      {user?.id && <MenuLink to={`/creator/${user.id}`}>{t('nav.myCreatorPage')}</MenuLink>}
                      <MenuLink to="/profile">{t('nav.profile')}</MenuLink>
                      {isAdmin && <MenuLink to="/admin">{t('nav.adminPage')}</MenuLink>}
                      <button type="button" onClick={() => { setUserOpen(false); useFeedback.getState().open(); }} className="block w-full px-4 py-2.5 text-left text-[15px] text-ink/85 hover:bg-card-active hover:text-ink">{t('footer.feedback')}</button>
                      <button type="button" onClick={handleLogout} className="block w-full border-t border-line px-4 pb-2.5 pt-3 text-left text-[15px] text-muted hover:text-ink">
                        {t('nav.logout')}
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" state={back} className="hidden min-h-[44px] items-center whitespace-nowrap px-2 text-[15px] text-ink/80 hover:text-ink sm:inline-flex">{t('nav.login')}</Link>
                <Link to="/login" state={back} className="btn-line btn-sm whitespace-nowrap bg-night/40" data-testid="header-start">{t('nav.start')}</Link>
              </>
            )}
            <button type="button" className="-mr-2 flex h-11 w-11 items-center justify-center lg:hidden" onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')} aria-expanded={menuOpen} data-testid="menu-toggle">
              {menuOpen ? <IoCloseOutline size={28} /> : <IoMenuOutline size={27} />}
            </button>
          </div>
        </div>
      </header>

      {/* 휴대폰·태블릿: 화면 가득 펼치는 메뉴 */}
      {menuOpen && (
        <nav className="fade-in fixed inset-x-0 bottom-0 top-16 z-[49] overflow-y-auto bg-night sm:top-[72px] lg:hidden" aria-label={t('nav.main')} data-testid="mobile-menu">
          <div className="page flex min-h-full flex-col pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3">
            {NAV.map((item) => <BigLink key={item.to} to={item.to}>{t(item.labelKey)}</BigLink>)}
            {isAdmin && <BigLink to="/admin" testId="mobile-nav-admin">{t('nav.admin')}</BigLink>}
            <div className="mt-8 flex flex-wrap items-baseline gap-x-7 gap-y-1 text-[16px] text-muted">
              {/* 휴대폰은 바로 설치 안내, 이미 홈 화면에서 연 사람에게는 스토어 출시 안내 */}
              {(platform.ios || platform.android) && !isStandalone()
                ? <button type="button" className="min-h-[44px] text-ink" data-testid="menu-install" onClick={() => { setMenuOpen(false); useInstall.getState().open(); }}>{t('nav.install')}</button>
                : <button type="button" className="min-h-[44px] hover:text-ink" onClick={() => { setMenuOpen(false); openApp('app'); }}>{t('nav.getApp')}</button>}
              {isAuthenticated
                ? <Link to="/me/combos" className="inline-flex min-h-[44px] items-center hover:text-ink">{t('nav.myCombos')}</Link>
                : <Link to="/login" state={back} className="inline-flex min-h-[44px] items-center hover:text-ink">{t('nav.login')}</Link>}
              <button type="button" className="min-h-[44px] hover:text-ink" data-testid="menu-feedback" onClick={() => { setMenuOpen(false); useFeedback.getState().open(); }}>{t('footer.feedback')}</button>
            </div>
            <LanguageSwitch className="mt-6 max-w-[220px]" />
          </div>
        </nav>
      )}
    </>
  );
}

function BigLink({ to, testId, children }) {
  return (
    <NavLink to={to} data-testid={testId}
      className={({ isActive }) => `flex min-h-[66px] items-center gap-3.5 border-b border-line font-display text-[25px] tracking-[-0.03em] ${isActive ? 'text-ink' : 'text-ink/70'}`}>
      {({ isActive }) => <>{children}{isActive && <span className="lit-dot" />}</>}
    </NavLink>
  );
}

function MenuLink({ to, children }) {
  return <Link to={to} className="block px-4 py-2.5 text-[15px] text-ink/85 hover:bg-card-active hover:text-ink">{children}</Link>;
}

export default Header;
