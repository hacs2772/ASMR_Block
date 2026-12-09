import React from 'react';
import i18n from '../../locales';
import { reportError } from '../../lib/errorReport';

/**
 * 화면을 그리다 멈추면 하얀 화면 대신 안내 + 새로고침 버튼 (오류는 저절로 관리자에게).
 * resetKey(지금 주소)가 바뀌면 다시 그려 봄 → 머리글 메뉴로 다른 화면에 가면 바로 풀림
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    reportError('render', error, info?.componentStack);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page pb-20 pt-16" data-testid="crash">
        <div className="card mx-auto max-w-md p-8 text-center">
          <h1 className="text-2xl">{i18n.t('crash.title')}</h1>
          <p className="mt-3 text-sm text-muted">{i18n.t('crash.body')}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-pink" onClick={() => window.location.reload()} data-testid="crash-reload">{i18n.t('crash.reload')}</button>
            <a href="/" className="btn-line">{i18n.t('crash.home')}</a>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
