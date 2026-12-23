import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import AppVersionManager from '../components/admin/AppVersionManager';
import BlockReview from '../components/admin/BlockReview';
import CategoryManager from '../components/admin/CategoryManager';
import CoinManager from '../components/admin/CoinManager';
import ErrorList from '../components/admin/ErrorList';
import FeedbackList from '../components/admin/FeedbackList';
import ReportList from '../components/admin/ReportList';
import StatsPanel from '../components/admin/StatsPanel';
import { adminApi } from '../api/api';
import useAuthStore from '../store/authStore';

const TABS = [
  { key: 'stats', label: '통계' },
  { key: 'review', label: '블록 승인' },
  { key: 'reports', label: '신고' },
  { key: 'feedback', label: '의견' },
  { key: 'errors', label: '오류' },
  { key: 'categories', label: '트리거 종류' },
  { key: 'coins', label: '코인' },
  { key: 'app', label: '앱 버전' },
];

/** 관리자 페이지: 관리자 계정으로 로그인했을 때만 (서버도 ADMIN 권한을 다시 확인) */
function AdminPage() {
  const { user, isAuthenticated } = useAuthStore();
  const [tab, setTab] = useState(() => {
    let last = null;
    try { last = sessionStorage.getItem('adminTab'); } catch { /* 처음 탭으로 */ }
    return TABS.some((x) => x.key === last) ? last : 'stats';
  });
  const [pending, setPending] = useState(null);
  const [newFeedback, setNewFeedback] = useState(null);
  const [openReports, setOpenReports] = useState(null);
  const [openErrors, setOpenErrors] = useState(null);
  // 처음 들어오면 배지 숫자(승인 대기·새 신고·새 의견)를 한 번 받아 둠
  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    adminApi.stats().then((s) => {
      setPending(s.content.pendingBlocks);
      setNewFeedback(s.newFeedback);
      setOpenReports(s.openReports);
    }).catch(() => {});
    adminApi.clientErrors(false, 0, 1).then((d) => setOpenErrors(d.pageInfo?.totalElements ?? 0)).catch(() => {});
  }, [user?.role]);

  if (!isAuthenticated) return <Navigate to="/login" state={{ from: '/admin' }} replace />;
  if (user && user.role !== 'ADMIN') {
    return (
      <div className="page pt-20 sm:pt-28">
        <h1 className="h-page">관리자만 볼 수 있어요</h1>
        <p className="mt-4 text-muted">관리자 계정으로 로그인해 주세요.</p>
        <Link to="/" className="btn-text mt-4"><span>홈으로</span></Link>
      </div>
    );
  }
  const choose = (key) => {
    setTab(key);
    try { sessionStorage.setItem('adminTab', key); } catch { /* 저장 못 해도 괜찮음 */ }
  };

  const counts = {
    review: [pending, 'pending-count'], reports: [openReports, 'report-count'],
    feedback: [newFeedback, 'feedback-count'], errors: [openErrors, 'error-count'],
  };

  return (
    <div className="page pt-10 sm:pt-16">
      <h1 className="h-page">관리자 페이지</h1>
      <p className="mt-4 max-w-[44em] text-muted">숫자와 의견을 보고, 올라온 블록·신고·트리거 종류를 관리해요. 여기서 바꾸면 앱과 웹에 바로 보여요.</p>

      <div className="tabs no-bar mt-7 overflow-x-auto" role="tablist">
        {TABS.map((t) => {
          const [count, testId] = counts[t.key] || [];
          return (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => choose(t.key)} data-testid={`admin-tab-${t.key}`} className="tab">
              {t.label}{count > 0 && <span className="text-[14px] text-lamp-text" data-testid={testId}>{count}</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        {tab === 'stats' && <StatsPanel onOpenFeedback={() => choose('feedback')} onOpenReports={() => choose('reports')} />}
        {tab === 'review' && <BlockReview onPendingCount={setPending} />}
        {tab === 'reports' && <ReportList onOpenCount={setOpenReports} />}
        {tab === 'feedback' && <FeedbackList onNewCount={setNewFeedback} />}
        {tab === 'errors' && <ErrorList onOpenCount={setOpenErrors} />}
        {tab === 'categories' && <CategoryManager />}
        {tab === 'coins' && <CoinManager />}
        {tab === 'app' && <AppVersionManager />}
      </div>
    </div>
  );
}

export default AdminPage;
