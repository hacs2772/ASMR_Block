import React from 'react';

/** 내 정보의 한 묶음: 왼쪽 이름표와 설명, 오른쪽 내용 (휴대폰은 위아래). as="form"이면 폼 */
function Setting({ as: Tag = 'section', title, hint, children, testId, ...rest }) {
  return (
    <Tag className="setting" data-testid={testId} {...rest}>
      <div>
        <h2 className="setting-title">{title}</h2>
        {hint && <p className="setting-hint">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </Tag>
  );
}

export default Setting;
