import React from 'react';
import { IoArrowDownOutline, IoArrowUpOutline, IoCreateOutline, IoEyeOffOutline, IoEyeOutline } from 'react-icons/io5';
import BlockLoader from '../brand/BlockLoader';

/** 관리자 화면 공통 부품: 제목 줄 · 고르기 줄 · 불러오는 중/빈 안내 · 목록 줄의 순서/고치기/숨기기 버튼 */
export function AdminHead({ title, children, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
      <div className="min-w-0 max-w-[46em]">
        {title && <h2 className="mb-2 text-[23px] leading-snug">{title}</h2>}
        {children && <p className="text-[15px] leading-relaxed text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}

/** 거르기: [{ label, testId }] 중 하나 (고른 것에만 몇 개인지) */
export function AdminFilter({ options, value, onChange, count }) {
  return (
    <div className="mt-6 flex flex-wrap gap-2">
      {options.map((o, i) => (
        <button key={o.label} type="button" className={`chip ${value === i ? 'chip-on' : ''}`} onClick={() => onChange(i)}
          aria-pressed={value === i} data-testid={o.testId}>
          {o.label}{value === i && count !== null && count !== undefined ? ` ${count}` : ''}
        </button>
      ))}
    </div>
  );
}

/** 목록: 받는 중(null) → 움직이는 블록, 비었으면 한 줄 안내, 있으면 얇은 선으로 나눈 줄 */
export function AdminList({ items, empty, children }) {
  if (items === null) return <div className="py-16"><BlockLoader small label="불러오는 중" /></div>;
  if (items.length === 0) return <p className="mt-8 border-t border-line pt-8 text-muted">{empty}</p>;
  return <div className="rows mt-7">{items.map(children)}</div>;
}

export function HiddenBadge() {
  return <span className="ml-1.5 text-[14px] text-faint">숨김</span>;
}

export function RowActions({ first, last, active, onUp, onDown, onEdit, onToggle }) {
  const cls = 'flex h-10 w-10 items-center justify-center text-[18px] text-muted transition-colors hover:text-ink disabled:opacity-25';
  return (
    <div className="-mr-2 flex items-center">
      <button type="button" className={cls} onClick={onUp} disabled={first} aria-label="위로"><IoArrowUpOutline /></button>
      <button type="button" className={cls} onClick={onDown} disabled={last} aria-label="아래로"><IoArrowDownOutline /></button>
      <button type="button" className={cls} onClick={onEdit} aria-label="고치기"><IoCreateOutline /></button>
      <button type="button" className={cls} onClick={onToggle} aria-label={active ? '숨기기' : '다시 보이기'} title={active ? '숨기기' : '다시 보이기'}>
        {active ? <IoEyeOutline /> : <IoEyeOffOutline />}
      </button>
    </div>
  );
}
