import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import 'react-toastify/dist/ReactToastify.css';

import { VideoModal } from './components/block/VideoModal';
import { ComingSoonModal } from './components/common/ComingSoon';
import { FeedbackFab, FeedbackModal } from './components/common/Feedback';
import NowBar from './components/common/NowBar';
import { ReportModal } from './components/common/Report';
import { BuyModal } from './components/coin/BuyModal';
import { InstallModal, listenInstallPrompt } from './components/common/Install';
import ErrorBoundary from './components/common/ErrorBoundary';
import Footer from './components/common/Footer';
import { GuideModal } from './components/guide/GuideModal';
import Header from './components/common/Header';
import ServerBanner from './components/common/ServerBanner';
import { useServerStatus } from './lib/serverStatus';
import BlockLoader from './components/brand/BlockLoader';
import { LoginPage, SignupPage } from './pages/AuthPages';
import CombosPage from './pages/CombosPage';
import HomePage from './pages/HomePage';
import ListenPage from './pages/ListenPage';
import ShopPage from './pages/ShopPage';
import InviteRedeemer from './components/common/InviteRedeemer';
import useAuthStore from './store/authStore';
import useFreshMorning from './hooks/useFreshMorning';
import { installErrorReporting } from './lib/errorReport';

/**
 * 자주 열지 않는 화면은 열 때 받아 옴 (첫 화면 파일이 작아져서 휴대폰에서 빨리 뜸).
 * 새로 배포해서 예전 조각 파일이 없어졌으면 한 번만 새로 고침 (새 index.html이 새 조각을 가리킴)
 */
const CHUNK_RELOADED = 'asmr.chunkReload';
function page(load, name = 'default') {
  return lazy(() => load()
    .then((m) => {
      try { sessionStorage.removeItem(CHUNK_RELOADED); } catch { /* 괜찮음 */ }
      return { default: m[name] };
    })
    .catch((e) => {
      let again = false;
      try {
        again = sessionStorage.getItem(CHUNK_RELOADED) !== '1';
        if (again) sessionStorage.setItem(CHUNK_RELOADED, '1');
      } catch { /* 저장소를 못 쓰면 새로 고치지 않음 */ }
      if (!again) throw e;
      window.location.reload();
      return new Promise(() => {});
    }));
}
const AdminPage = page(() => import('./pages/AdminPage'));
const CreatePage = page(() => import('./pages/CreatePage'));
const SellPage = page(() => import('./pages/SellPage'));
const RecordingGuidePage = page(() => import('./pages/RecordingGuidePage'));
const CreatorPage = page(() => import('./pages/CreatorPage'));
const GuidePage = page(() => import('./pages/GuidePage'));
const RequestsPage = page(() => import('./pages/RequestsPage'));
const TingleTestPage = page(() => import('./pages/TingleTestPage'));
const InvitePage = page(() => import('./pages/InvitePage'));
const MyCombosPage = page(() => import('./pages/MyCombosPage'));
const ProfilePage = page(() => import('./pages/ProfilePage'));
const PrivacyPage = page(() => import('./pages/LegalPages'), 'PrivacyPage');
const TermsPage = page(() => import('./pages/LegalPages'), 'TermsPage');
const DeleteAccountPage = page(() => import('./pages/LegalPages'), 'DeleteAccountPage');
const CreditsPage = page(() => import('./pages/CreditsPage'));

/** 화면을 옮기면 맨 위부터 (#내용으로 가는 링크는 그대로) */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, hash]);
  return null;
}

/** 예전 주소(/editor/3)로 들어와도 새 주소로 */
function EditorRedirect() {
  const { playlistId } = useParams();
  return <Navigate to={playlistId ? `/create/${playlistId}` : '/create'} replace />;
}

/**
 * 언어를 바꾸면 화면을 새로 그려서 서버 글(블록·조합 이름, 트리거 이름, 오류 문장)을 새 언어로 다시 받음.
 * 하던 것이 있는 화면(편집기·듣기·블록 판매·관리자·팅글 찾기)은 그대로 두고 그 화면이 useLangChange로 필요한 것만 다시 받음
 */
const KEEP_ON_LANG_CHANGE = /^\/(create|listen|sell|admin|tingle-test)(\/|$)/;
function LangKeyed({ children }) {
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <React.Fragment key={KEEP_ON_LANG_CHANGE.test(pathname) ? 'keep' : i18n.language}>{children}</React.Fragment>
    </ErrorBoundary>
  );
}

listenInstallPrompt();
installErrorReporting();

function App() {
  useFreshMorning();
  const fetchMe = useAuthStore((s) => s.fetchMe);
  useEffect(() => { fetchMe(); }, [fetchMe]);
  // 점검이 끝나면(다시 열렸어요) 내 정보를 다시 받음 (켤 때 못 받았을 수 있어서)
  const serverBack = useServerStatus((s) => s.back);
  useEffect(() => { if (serverBack) fetchMe(); }, [serverBack, fetchMe]);

  return (
    <Router>
      <ScrollToTop />
      <InviteRedeemer />
      <div className="flex min-h-screen flex-col bg-night">
        <Header />
        <ServerBanner />
        {/* 바닥글은 늘 첫 화면 아래에서 시작: 내용이 오기 전에 먼저 보였다가 밀려나지 않게 (머리글 + 바닥글 위 여백을 뺀 높이) */}
        <main className="min-h-[calc(100svh-11rem)] flex-1 sm:min-h-[calc(100svh-13.5rem)]">
          <LangKeyed>
          <Suspense fallback={<div className="flex justify-center py-24"><BlockLoader /></div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/combos" element={<CombosPage />} />
            <Route path="/create" element={<CreatePage />} />
            <Route path="/create/:id" element={<CreatePage />} />
            <Route path="/sell" element={<SellPage />} />
            <Route path="/sell/guide" element={<RecordingGuidePage />} />
            <Route path="/creator/:id" element={<CreatorPage />} />
            <Route path="/guide" element={<GuidePage />} />
            <Route path="/requests" element={<RequestsPage />} />
            <Route path="/tingle-test" element={<TingleTestPage />} />
            <Route path="/i/:code" element={<InvitePage />} />
            <Route path="/listen/:id" element={<ListenPage />} />
            <Route path="/me/combos" element={<MyCombosPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/delete-account" element={<DeleteAccountPage />} />
            <Route path="/credits" element={<CreditsPage />} />
            {/* 예전 주소 */}
            <Route path="/explore" element={<Navigate to="/shop" replace />} />
            <Route path="/playlists" element={<Navigate to="/me/combos" replace />} />
            <Route path="/editor" element={<EditorRedirect />} />
            <Route path="/editor/:playlistId" element={<EditorRedirect />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          </LangKeyed>
        </main>
        <Footer />
        <ComingSoonModal />
        <VideoModal />
        <FeedbackModal />
        <ReportModal />
        <BuyModal />
        <InstallModal />
        <GuideModal />
        <NowBar />
        <FeedbackFab />
        <ToastContainer position="bottom-center" autoClose={2800} hideProgressBar theme="dark" style={{ marginBottom: 'env(safe-area-inset-bottom)' }} />
      </div>
    </Router>
  );
}

export default App;
