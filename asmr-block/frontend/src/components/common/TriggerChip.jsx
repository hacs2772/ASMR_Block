import React from 'react';
import { lightOf } from '../../lib/glass';

/**
 * 트리거 고르기 칩: 앞에 그 트리거 색 작은 불빛. 안 고르면 흐리게, 고르면 불이 켜짐.
 * 상점·판매·요청판·편집기 블록함에서 같이 씀 (color = 트리거 묶음 색)
 */
function TriggerChip({ color, on, className = '', children, ...rest }) {
  const light = lightOf({ color });
  return (
    <button type="button" aria-pressed={!!on} className={`chip chip-trigger ${on ? 'chip-on' : ''} ${className}`}
      style={{ '--dot': light, '--dot-glow': `0 0 10px 2px ${light}b0` }} {...rest}>
      {children}
    </button>
  );
}

export default TriggerChip;
