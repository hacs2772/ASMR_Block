import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuthStore from '../../store/authStore';

/** 할 일 하나에 집중하는 화면(쌓기·로그인·관리자)에는 아래 탭이 없음 */
const HIDDEN = /^\/(create|login|signup|admin)(\/|$)/;

/**
 * 휴대폰 화면의 아래 탭 5칸: 앱과 같은 순서·이름 (글자만, 고른 탭 위에 작은 불빛). 태블릿부터는 위 메뉴가 있어 안 보임.
 * 떠 있는 동안 html에 has-tabs를 붙여서 아래 띠·안내 글·바닥글이 그만큼 올라감 (global.css --dock)
 */
function TabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const shown = !HIDDEN.test(pathname);
  useEffect(() => {
    document.documentElement.classList.toggle('has-tabs', shown);
    return () => document.documentElement.classList.remove('has-tabs');
  }, [shown]);
  if (!shown) return null;
  const tabs = [
    { key: 'home', to: '/', on: pathname === '/' },
    { key: 'shop', to: '/shop', on: pathname.startsWith('/shop') },
    { key: 'combos', to: '/combos', on: pathname.startsWith('/combos') },
    // 앱의 "만들기" 탭처럼 내 조합 목록부터. 로그인 전에는 바로 쌓아 보기
    { key: 'edit', to: isAuthenticated ? '/me/combos' : '/create', on: pathname.startsWith('/me/combos') },
    { key: 'sell', to: '/sell', on: pathname.startsWith('/sell') },
  ];
  return (
    <nav className="tab-bar" aria-label={t('tabs.label')} data-testid="tab-bar">
      {tabs.map((tab) => (
        <Link key={tab.key} to={tab.to} aria-current={tab.on ? 'page' : undefined} data-testid={`tab-${tab.key}`}
          onClick={(e) => { if (tab.on && pathname === tab.to) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }}>
          {t(`tabs.${tab.key}`)}
        </Link>
      ))}
    </nav>
  );
}

export default TabBar;
