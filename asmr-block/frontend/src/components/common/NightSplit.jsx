import React from 'react';
import night from '../../assets/hero/night.webp';

/** 왼쪽은 글과 폼, 오른쪽은 불 끈 방 사진 (로그인·가입·초대). 좁은 화면에서는 사진 없이 글만 */
function NightSplit({ children, testId }) {
  return (
    <div className="night-split" data-testid={testId}>
      <img src={night} alt="" loading="lazy" className="night-photo" />
      <div className="page relative z-[1]"><div className="w-full max-w-[420px]">{children}</div></div>
    </div>
  );
}

export default NightSplit;
