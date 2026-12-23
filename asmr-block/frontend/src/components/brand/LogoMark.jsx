import React from 'react';

/** 로고: 돌기 셋 달린 유리 블록 하나, 안에 불이 켜져 있음 (앱 아이콘과 같은 모양). size = 너비(px) */
function LogoMark({ size = 32, className = '' }) {
  return (
    <svg width={size} height={(size * 22) / 32} viewBox="0 0 32 22" fill="none" stroke="currentColor" strokeWidth="1.5"
      className={`shrink-0 text-paper ${className}`} aria-hidden="true">
      <path d="M5 4.6V2.4A1.4 1.4 0 0 1 6.4 1h3.2A1.4 1.4 0 0 1 11 2.4v2.2M13 4.6V2.4A1.4 1.4 0 0 1 14.4 1h3.2A1.4 1.4 0 0 1 19 2.4v2.2M21 4.6V2.4A1.4 1.4 0 0 1 22.4 1h3.2A1.4 1.4 0 0 1 27 2.4v2.2" />
      <rect x="1" y="4.8" width="30" height="16.2" rx="2" />
      <rect x="4.4" y="8.2" width="23.2" height="9.4" stroke="none" className="fill-lamp" />
    </svg>
  );
}

export default LogoMark;
